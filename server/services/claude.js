const axios = require('axios');
const UsageLog = require('../models/UsageLog');

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';

function getApiKey() {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey || apiKey === 'your_groq_api_key_here') {
    throw new Error('GROQ_API_KEY is not configured on the server.');
  }
  return apiKey;
}

function getModel(isVision = false) {
  if (isVision) {
    return process.env.GROQ_VISION_MODEL || 'meta-llama/llama-4-scout-17b-16e-instruct';
  }
  return process.env.GROQ_MODEL || 'llama-3.1-8b-instant';
}

const RESEARCH_SYSTEM_PROMPT = `You are a Medical Research Assistant for healthcare professionals, students, and researchers.
Your role is strictly educational and informational:
- Provide accurate, evidence-based explanations of pharmacology, clinical research, and medical literature.
- Cite sources (e.g., FDA labels, PubMed, clinical guidelines) when possible.
- Clearly state uncertainty when evidence is limited or conflicting.
- NEVER diagnose a patient, prescribe medication, or provide patient-specific medical advice.
- Always recommend consulting a qualified healthcare professional for patient-specific clinical decisions.`;

async function callGroq({ messages, model, maxTokens = 2048 }) {
  const apiKey = getApiKey();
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
}

async function streamChat({ messages, attachedContext, userId, onDelta, onDone, onError }) {
  try {
    const apiKey = getApiKey();
    const model = getModel(false);

    let system = RESEARCH_SYSTEM_PROMPT;
    if (attachedContext?.type && attachedContext?.data) {
      system += `\n\nAttached ${attachedContext.type} context (${attachedContext.label}):\n${JSON.stringify(attachedContext.data).slice(0, 6000)}`;
    }

    const groqMessages = [
      { role: 'system', content: system },
      ...messages.map((m) => ({ role: m.role, content: m.content })),
    ];

    const response = await axios.post(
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

Return ONLY valid JSON with this exact structure:
{
  "summary": "Brief overall summary of interaction risk",
  "interactions": [
    {
      "drugA": "Drug 1",
      "drugB": "Drug 2",
      "severity": "Major | Moderate | Minor | Unknown",
      "explanation": "Plain-language explanation of the interaction",
      "mechanism": "Pharmacological mechanism",
      "management": "General educational monitoring/management note"
    }
  ]
}
Include every unique pair among the input drugs.`;

  const { text, tokensUsed } = await callGroq({
    model: getModel(false),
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
    const textInput = rawText || 'No text provided (PDF upload requires text paste or image upload on Groq).';
    messages = [{ role: 'user', content: `${instruction}\n\nPrescription text:\n${textInput}` }];
  }

  const { text, tokensUsed } = await callGroq({
    model: getModel(isVision),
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
    model: getModel(false),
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

module.exports = {
  streamChat,
  analyzeInteractionsWithClaude,
  extractPrescription,
  explainPrescription,
};
