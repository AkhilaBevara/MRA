const Anthropic = require('@anthropic-ai/sdk');
const UsageLog = require('../models/UsageLog');

function getClient() {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey || apiKey === 'your_anthropic_api_key_here') {
    throw new Error('ANTHROPIC_API_KEY is not configured on the server.');
  }
  return new Anthropic({ apiKey });
}

function getModel() {
  const model = process.env.CLAUDE_MODEL;
  if (!model) {
    throw new Error('CLAUDE_MODEL environment variable is not set.');
  }
  return model;
}

const RESEARCH_SYSTEM_PROMPT = `You are a Medical Research Assistant for healthcare professionals, students, and researchers.
Your role is strictly educational and informational:
- Provide accurate, evidence-based explanations of pharmacology, clinical research, and medical literature.
- Cite sources (e.g., FDA labels, PubMed, clinical guidelines) when possible.
- Clearly state uncertainty when evidence is limited or conflicting.
- NEVER diagnose a patient, prescribe medication, or provide patient-specific medical advice.
- Always recommend consulting a qualified healthcare professional for patient-specific clinical decisions.`;

async function streamChat({ messages, attachedContext, userId, onDelta, onDone, onError }) {
  try {
    const client = getClient();
    const model = getModel();

    let system = RESEARCH_SYSTEM_PROMPT;
    if (attachedContext?.type && attachedContext?.data) {
      system += `\n\nAttached ${attachedContext.type} context (${attachedContext.label}):\n${JSON.stringify(attachedContext.data).slice(0, 6000)}`;
    }

    const stream = await client.messages.stream({
      model,
      max_tokens: 2048,
      system,
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
    });

    let fullText = '';
    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta?.type === 'text_delta') {
        const chunk = event.delta.text;
        fullText += chunk;
        onDelta(chunk);
      }
    }

    const finalMsg = await stream.finalMessage();
    const tokensUsed = (finalMsg.usage?.input_tokens || 0) + (finalMsg.usage?.output_tokens || 0);

    await UsageLog.create({
      user: userId,
      action: 'ai_chat',
      service: 'claude',
      status: 'success',
      tokensUsed,
    });

    onDone(fullText, tokensUsed);
  } catch (err) {
    await UsageLog.create({
      user: userId,
      action: 'ai_chat',
      service: 'claude',
      status: 'error',
      errorMessage: err.message,
    }).catch(() => {});
    onError(err);
  }
}

async function analyzeInteractionsWithClaude({ drugs, fdaSnippets, userId }) {
  const client = getClient();
  const model = getModel();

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

  const res = await client.messages.create({
    model,
    max_tokens: 2048,
    messages: [{ role: 'user', content: prompt }],
  });

  const tokensUsed = (res.usage?.input_tokens || 0) + (res.usage?.output_tokens || 0);
  await UsageLog.create({
    user: userId,
    action: 'interaction_check',
    service: 'claude',
    status: 'success',
    tokensUsed,
  });

  const text = res.content?.[0]?.text || '{}';
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  return JSON.parse(jsonMatch ? jsonMatch[0] : text);
}

async function extractPrescription({ fileBuffer, mimeType, rawText, userId }) {
  const client = getClient();
  const model = getModel();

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

  const content = [];
  if (fileBuffer && mimeType) {
    if (mimeType === 'application/pdf') {
      content.push({
        type: 'document',
        source: { type: 'base64', media_type: 'application/pdf', data: fileBuffer.toString('base64') },
      });
    } else {
      content.push({
        type: 'image',
        source: { type: 'base64', media_type: mimeType, data: fileBuffer.toString('base64') },
      });
    }
    content.push({ type: 'text', text: instruction });
  } else {
    content.push({ type: 'text', text: `${instruction}\n\nPrescription text:\n${rawText}` });
  }

  const res = await client.messages.create({
    model,
    max_tokens: 2048,
    messages: [{ role: 'user', content }],
  });

  const tokensUsed = (res.usage?.input_tokens || 0) + (res.usage?.output_tokens || 0);
  await UsageLog.create({
    user: userId,
    action: 'prescription_extract',
    service: 'claude',
    status: 'success',
    tokensUsed,
  });

  const text = res.content?.[0]?.text || '{"medicines":[]}';
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  return JSON.parse(jsonMatch ? jsonMatch[0] : text);
}

async function explainPrescription({ medicines, fdaDataMap, userId }) {
  const client = getClient();
  const model = getModel();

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

  const res = await client.messages.create({
    model,
    max_tokens: 3000,
    messages: [{ role: 'user', content: prompt }],
  });

  const tokensUsed = (res.usage?.input_tokens || 0) + (res.usage?.output_tokens || 0);
  await UsageLog.create({
    user: userId,
    action: 'prescription_explain',
    service: 'claude',
    status: 'success',
    tokensUsed,
  });

  const text = res.content?.[0]?.text || '{}';
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  return JSON.parse(jsonMatch ? jsonMatch[0] : text);
}

module.exports = {
  streamChat,
  analyzeInteractionsWithClaude,
  extractPrescription,
  explainPrescription,
};
