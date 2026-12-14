const axios = require('axios');
const pdfParse = require('pdf-parse');
const UsageLog = require('../models/UsageLog');
const { getCachedOrFetch } = require('./httpClient');

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODELS_URL = 'https://api.groq.com/openai/v1/models';

const PREFERRED_TEXT_MODELS = [
  'llama-3.1-8b-instant',
  'llama-3.3-70b-versatile',
  'openai/gpt-oss-20b',
  'qwen/qwen3-32b',
  'gemma2-9b-it',
  'mixtral-8x7b-32768',
];

const PREFERRED_VISION_MODELS = [
  'meta-llama/llama-4-scout-17b-16e-instruct',
  'meta-llama/llama-4-maverick-17b-128e-instruct',
];

let cachedTextModel = null;
let cachedVisionModel = null;

function getApiKey() {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey || apiKey === 'your_groq_api_key_here') {
    throw new Error('GROQ_API_KEY is not configured on the server.');
  }
  return apiKey.trim();
}

function getModel(isVision = false) {
  if (isVision) {
    return cachedVisionModel || process.env.GROQ_VISION_MODEL || PREFERRED_VISION_MODELS[0];
  }
  return cachedTextModel || process.env.GROQ_MODEL || PREFERRED_TEXT_MODELS[0];
}

async function discoverGroqModel(apiKey, isVision = false) {
  const res = await axios.get(GROQ_MODELS_URL, {
    headers: { Authorization: `Bearer ${apiKey}` },
    timeout: 15000,
  });
  const ids = (res.data?.data || [])
    .map((m) => m.id)
    .filter(
      (id) =>
        id &&
        !id.includes('whisper') &&
        !id.includes('guard') &&
        !id.includes('tts') &&
        !id.includes('orpheus')
    );

  const preferred = isVision ? PREFERRED_VISION_MODELS : PREFERRED_TEXT_MODELS;
  const match = preferred.find((p) => ids.includes(p)) || ids[0];
  if (!match) {
    throw new Error('No active Groq chat models found for this API key.');
  }
  if (isVision) cachedVisionModel = match;
  else cachedTextModel = match;
  return match;
}

function extractAxiosError(err) {
  const data = err.response?.data;
  if (data?.error?.message) return `Groq API (${err.response.status}): ${data.error.message}`;
  if (typeof data === 'string' && data.trim()) return `Groq API (${err.response?.status}): ${data}`;
  return err.message || 'Groq API request failed';
}

const RESEARCH_SYSTEM_PROMPT = `You are a helpful, clear Medical Research Assistant for healthcare professionals, students, and researchers.
Respond in a clean, easy-to-read, well-structured ChatGPT-style format:
- Start with a short, plain-language 1–2 sentence summary so anyone can grasp the main idea immediately.
- Organize details using clear Markdown headings (###), concise bullet points, and **bold** key terms.
- Explain complex pharmacology or clinical concepts in simple, understandable language alongside technical terms.
- Cite well-known guidelines or FDA/PubMed facts only when confident—NEVER invent DOIs, paper titles, or fake references. Clearly state uncertainty if evidence is limited.
- NEVER diagnose a patient, prescribe medication, or give patient-specific clinical orders; remind the user to consult a qualified healthcare professional for patient-specific decisions.`;

async function callGroq({ messages, isVision = false, maxTokens = 2048 }) {
  const apiKey = getApiKey();
  let model = getModel(isVision);

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await axios.post(
        GROQ_URL,
        {
          model,
          messages,
          max_tokens: maxTokens,
          temperature: 0.3,
        },
        {
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          timeout: 30000,
        }
      );
      const text = res.data?.choices?.[0]?.message?.content || '';
      const tokensUsed = res.data?.usage?.total_tokens || 0;
      return { text, tokensUsed };
    } catch (err) {
      const status = err.response?.status;
      if (attempt === 0 && (status === 404 || status === 400)) {
        try {
          model = await discoverGroqModel(apiKey, isVision);
          continue;
        } catch (discErr) {
          throw new Error(extractAxiosError(discErr));
        }
      }
      throw new Error(extractAxiosError(err));
    }
  }
}

async function streamChat({ messages, attachedContext, userId, onDelta, onDone, onError }) {
  try {
    const apiKey = getApiKey();
    let model = getModel(false);

    let system = RESEARCH_SYSTEM_PROMPT;
    if (attachedContext?.type && attachedContext?.data) {
      system += `\n\nAttached ${attachedContext.type} context (${attachedContext.label}):\n${JSON.stringify(attachedContext.data).slice(0, 6000)}`;
    }

    const groqMessages = [
      { role: 'system', content: system },
      ...messages.map((m) => ({ role: m.role, content: m.content })),
    ];

    let response;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        response = await axios.post(
          GROQ_URL,
          {
            model,
            messages: groqMessages,
            max_tokens: 2048,
            stream: true,
          },
          {
            headers: {
              Authorization: `Bearer ${apiKey}`,
              'Content-Type': 'application/json',
            },
            responseType: 'stream',
            timeout: 60000,
          }
        );
        break;
      } catch (err) {
        const status = err.response?.status;
        if (attempt === 0 && (status === 404 || status === 400)) {
          model = await discoverGroqModel(apiKey, false);
          continue;
        }
        throw new Error(extractAxiosError(err));
      }
    }

    let fullText = '';
    let buffer = '';

    response.data.on('data', (chunk) => {
      buffer += chunk.toString();
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data: ')) continue;
        const dataStr = trimmed.slice(6);
        if (dataStr === '[DONE]') continue;
        try {
          const parsed = JSON.parse(dataStr);
          const delta = parsed.choices?.[0]?.delta?.content;
          if (delta) {
            fullText += delta;
            onDelta(delta);
          }
        } catch {
          // Ignore partial JSON chunks
        }
      }
    });

    response.data.on('end', async () => {
      await UsageLog.create({
        user: userId,
        action: 'ai_chat',
        service: 'groq',
        status: 'success',
        tokensUsed: 0,
      }).catch(() => {});
      onDone(fullText, 0);
    });

    response.data.on('error', (err) => {
      onError(err);
    });
  } catch (err) {
    await UsageLog.create({
      user: userId,
      action: 'ai_chat',
      service: 'groq',
      status: 'error',
      errorMessage: err.message,
    }).catch(() => {});
    onError(err);
  }
}

async function analyzeInteractionsWithClaude({ drugs, fdaSnippets, userId }) {
  const prompt = `Analyze pairwise drug-drug interactions for these medications: ${drugs.join(', ')}.

Here are relevant openFDA label drug_interactions excerpts where available:
${JSON.stringify(fdaSnippets, null, 2).slice(0, 8000)}

Write all explanations in simple, everyday, human-understandable language (avoid heavy medical jargon, or explain it in plain English).
For each pair, predict a clear verdict:
- "Safe": No significant interaction, or generally safe to take together under standard dosing.
- "Risky": Moderate, Major, or uncertain/potentially harmful interaction that needs caution, monitoring, or avoidance.

Return ONLY valid JSON with this exact structure:
{
  "overallVerdict": "Safe | Risky",
  "summary": "1-2 simple sentences summarizing whether this combination is generally safe or risky and why.",
  "interactions": [
    {
      "drugA": "Drug 1",
      "drugB": "Drug 2",
      "verdict": "Safe | Risky",
      "severity": "None | Minor | Moderate | Major | Unknown",
      "explanation": "Simple, easy-to-understand explanation of what happens when these two drugs are taken together.",
      "mechanism": "Plain-English explanation of why they interact (or 'No meaningful interaction in the body' if safe).",
      "management": "Simple, practical educational guidance (e.g., 'Generally safe together; follow normal dosing' or 'Avoid combining without doctor supervision')."
    }
  ]
}
Include every unique pair among the input drugs. Set overallVerdict to "Risky" if any pair is "Risky", otherwise "Safe".`;

  const { text, tokensUsed } = await callGroq({
    isVision: false,
    messages: [{ role: 'user', content: prompt }],
  });

  await UsageLog.create({
    user: userId,
    action: 'interaction_check',
    service: 'groq',
    status: 'success',
    tokensUsed,
  }).catch(() => {});

  const jsonMatch = text.match(/\{[\s\S]*\}/);
  return JSON.parse(jsonMatch ? jsonMatch[0] : text);
}

async function extractPrescription({ fileBuffer, mimeType, rawText, userId }) {
  const instruction = `Extract all medications from this prescription.
For each medication, return: drugName, strength, form, dose, frequency, duration, route, instructions, and uncertainFields (array of field names that are illegible, ambiguous, or missing).
Return ONLY valid JSON:
{
  "medicines": [
    {
      "drugName": "",
      "strength": "",
      "form": "",
      "dose": "",
      "frequency": "",
      "duration": "",
      "route": "",
      "instructions": "",
      "uncertainFields": []
    }
  ]
}`;

  let messages;
  let isVision = false;

  if (fileBuffer && mimeType && mimeType !== 'application/pdf') {
    isVision = true;
    const base64Url = `data:${mimeType};base64,${fileBuffer.toString('base64')}`;
    messages = [
      {
        role: 'user',
        content: [
          { type: 'image_url', image_url: { url: base64Url } },
          { type: 'text', text: instruction },
        ],
      },
    ];
  } else {
    let textInput = rawText || '';
    if (!textInput && fileBuffer && mimeType === 'application/pdf') {
      const pdfData = await pdfParse(fileBuffer);
      textInput = pdfData.text?.trim() || '';
    }
    if (!textInput) {
      throw new Error('Could not read text from the uploaded PDF. Please paste the prescription text or upload a clear image.');
    }
    messages = [{ role: 'user', content: `${instruction}\n\nPrescription text:\n${textInput}` }];
  }

  const { text, tokensUsed } = await callGroq({
    isVision,
    messages,
  });

  await UsageLog.create({
    user: userId,
    action: 'prescription_extract',
    service: 'groq',
    status: 'success',
    tokensUsed,
  }).catch(() => {});

  const jsonMatch = text.match(/\{[\s\S]*\}/);
  return JSON.parse(jsonMatch ? jsonMatch[0] : text);
}

async function explainPrescription({ medicines, fdaDataMap, userId }) {
  const prompt = `You are a medical education assistant. Explain each medication on this prescription in clear, simple language for educational purposes (NOT a diagnosis or prescribing instruction).
Medicines: ${JSON.stringify(medicines)}
openFDA reference snippets: ${JSON.stringify(fdaDataMap).slice(0, 6000)}

Return ONLY valid JSON:
{
  "explanations": [
    {
      "drugName": "",
      "whyPrescribed": "",
      "whenToTake": "",
      "howToTake": "",
      "commonSideEffects": [""],
      "seriousWarnings": [""],
      "foodAlcoholCautions": "",
      "missedDoseGuidance": "",
      "storage": ""
    }
  ],
  "dailySchedule": [
    { "timeOfDay": "Morning", "medicines": [""], "notes": "" }
  ],
  "questionsForDoctor": [""]
}`;

  const { text, tokensUsed } = await callGroq({
    isVision: false,
    messages: [{ role: 'user', content: prompt }],
    maxTokens: 3000,
  });

  await UsageLog.create({
    user: userId,
    action: 'prescription_explain',
    service: 'groq',
    status: 'success',
    tokensUsed,
  }).catch(() => {});

  const jsonMatch = text.match(/\{[\s\S]*\}/);
  return JSON.parse(jsonMatch ? jsonMatch[0] : text);
}

async function researchDrugWithGroq({ drugName, userId }) {
  const clean = drugName.trim();
  const key = `groq:drug:${clean.toLowerCase()}`;

  const { data } = await getCachedOrFetch({
    key,
    source: 'groq',
    ttlHours: 48,
    userId,
    action: 'drug_ai_research',
    fetcher: async () => {
      const prompt = `Provide a clear, easy-to-understand, ChatGPT-style educational pharmacology overview for the medication "${clean}".
If it is a brand name, regional name, or combination product, identify its generic active ingredient(s) and drug class.
Write every section in simple, well-structured plain English (use short paragraphs or bullet points with "- ").
If the name is not a recognized medication, state clearly that it could not be verified as a known drug.

Return ONLY valid JSON with these exact keys:
{
  "brandNames": ["Brand Name(s)"],
  "genericNames": ["Generic Name(s)"],
  "manufacturer": "Common manufacturer(s) or 'Various'",
  "pharmClass": ["Pharmacological class"],
  "relatedDrugs": ["4 to 5 related or alternative drug names"],
  "indicationsAndUsage": "Clear, plain-English summary of what this medicine is used for",
  "dosageAndAdministration": "Typical adult educational dosage ranges and how it is taken (remind user to follow their prescriber)",
  "contraindications": "Who should not take this medicine",
  "warnings": "Important warnings and precautions in plain language",
  "adverseReactions": "Common side effects vs. serious side effects to watch for",
  "drugInteractions": "Notable drug, food, and alcohol interactions",
  "pregnancyAndLactation": "Pregnancy and breastfeeding considerations",
  "storageAndHandling": "Standard storage guidance"
}`;

      const { text, tokensUsed } = await callGroq({
        isVision: false,
        messages: [{ role: 'user', content: prompt }],
        maxTokens: 2048,
      });

      await UsageLog.create({
        user: userId,
        action: 'drug_ai_research',
        service: 'groq',
        status: 'success',
        tokensUsed,
      }).catch(() => {});

      const jsonMatch = text.match(/\{[\s\S]*\}/);
      const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : text);

      return {
        id: `groq-${clean.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        brandNames: Array.isArray(parsed.brandNames) && parsed.brandNames.length ? parsed.brandNames : [clean],
        genericNames: Array.isArray(parsed.genericNames) ? parsed.genericNames : [],
        manufacturer: parsed.manufacturer || 'Groq AI Educational Summary',
        pharmClass: Array.isArray(parsed.pharmClass) ? parsed.pharmClass : [],
        relatedDrugs: Array.isArray(parsed.relatedDrugs) ? parsed.relatedDrugs : [],
        indicationsAndUsage: parsed.indicationsAndUsage || 'Not specified.',
        dosageAndAdministration: parsed.dosageAndAdministration || 'Not specified.',
        contraindications: parsed.contraindications || 'Not specified.',
        warnings: parsed.warnings || 'Not specified.',
        adverseReactions: parsed.adverseReactions || 'Not specified.',
        drugInteractions: parsed.drugInteractions || 'Not specified.',
        pregnancyAndLactation: parsed.pregnancyAndLactation || 'Not specified.',
        storageAndHandling: parsed.storageAndHandling || 'Store as directed on packaging.',
        aiGenerated: true,
        source: 'Groq AI Educational Summary',
      };
    },
  });

  return data;
}

async function autocompleteDrugsWithGroq(query, userId) {
  const clean = query.trim();
  if (!clean) return [];
  const key = `groq:autocomplete:${clean.toLowerCase()}`;

  const { data } = await getCachedOrFetch({
    key,
    source: 'groq',
    ttlHours: 72,
    userId,
    action: 'drug_autocomplete_ai',
    fetcher: async () => {
      const prompt = `List up to 8 real medication names (brand or generic) that start with or closely match "${clean}".
Return ONLY valid JSON: {"suggestions": ["Name 1", "Name 2"]}`;
      const { text } = await callGroq({
        isVision: false,
        messages: [{ role: 'user', content: prompt }],
        maxTokens: 256,
      });
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : '{"suggestions":[]}');
      return (parsed.suggestions || []).slice(0, 8).map((name, idx) => ({
        rxcui: `groq-${idx}-${name}`,
        name,
      }));
    },
  });

  return data;
}

module.exports = {
  streamChat,
  analyzeInteractionsWithClaude,
  extractPrescription,
  explainPrescription,
  researchDrugWithGroq,
  autocompleteDrugsWithGroq,
};
