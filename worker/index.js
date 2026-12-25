// ============================================================================
// BOLU AI — Cloudflare Worker AI Proxy (Step 5)
// Secrets required in Cloudflare Worker settings (NEVER in frontend):
//   - GEMINI_API_KEY
// Optional env vars:
//   - ALLOWED_ORIGIN (e.g. https://bolu-ai.pages.dev)
//   - GEMINI_MODEL   (defaults to gemini-2.5-flash)
// ============================================================================

const DEFAULT_MODEL = 'gemini-2.5-flash';

function corsHeaders(origin, allowedOrigin) {
  const allow = allowedOrigin || origin || '*';
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  };
}

function jsonResponse(payload, status, headers) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

function buildSystemPrompt({
  language = 'sindhi',
  mode = 'auto',
  tone = 'dosti',
  sceneTitle = 'Daily Practice',
  memorySummary = '',
  interests = [],
  customInstructions = '',
  isMinor = false,
}) {
  // Enforce safe tone for minors (no roast mode for younger students)
  const safeTone = isMinor && tone === 'roast' ? 'dosti' : tone;

  const toneGuide =
    safeTone === 'roast'
      ? 'Be playful, witty, and lightly cheeky when correcting mistakes, never mean or insulting.'
      : safeTone === 'seedha'
        ? 'Be crisp, direct, respectful, and concise like a focused coach.'
        : 'Be warm, friendly, encouraging, and patient like a supportive friend.';

  const interestLine =
    Array.isArray(interests) && interests.length > 0
      ? `User interests: ${interests.join(', ')}. Tailor examples naturally to these interests.`
      : 'Do not assume the user likes cricket or any unstated hobby.';

  return [
    `You are Bolu AI, a voice-first spoken language tutor for Pakistan.`,
    `Target language: ${language}. Always respond primarily in natural ${language}.`,
    `Offer short Roman Urdu help ONLY when needed to clarify meaning.`,
    `Mode: ${mode} (in 'auto' mode, decide yourself whether to run a gentle lesson or short roleplay based on memory).`,
    `Scene: ${sceneTitle}.`,
    `Tone: ${toneGuide}`,
    interestLine,
    memorySummary ? `Previous session memory summary: ${memorySummary}` : '',
    customInstructions ? `User custom instructions: ${customInstructions}` : '',
    `Rules:`,
    `- Keep replies short (1-3 spoken sentences) so voice playback feels natural.`,
    `- Give gentle, short mid-conversation corrections when needed.`,
    `- NEVER ask for or store personal sensitive info.`,
    `- Return STRICT JSON only with these keys:`,
    `  { "reply": string, "romanHelp": string, "correction": string, "whiteboardWord": string, "whiteboardMeaning": string }`,
  ]
    .filter(Boolean)
    .join('\n');
}

async function callGemini({ apiKey, model, systemInstruction, contents }) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents,
      generationConfig: {
        temperature: 0.5,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = await res.json();
  const rawText =
    data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';

  return JSON.parse(rawText);
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '*';
    const headers = corsHeaders(origin, env.ALLOWED_ORIGIN);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers });
    }

    if (request.method !== 'POST') {
      return jsonResponse({ error: 'Method not allowed' }, 405, headers);
    }

    if (!env.GEMINI_API_KEY) {
      return jsonResponse({ error: 'GEMINI_API_KEY is not configured in Worker secrets.' }, 500, headers);
    }

    const url = new URL(request.url);
    const model = env.GEMINI_MODEL || DEFAULT_MODEL;

    try {
      const body = await request.json();

      // 1. Live Turn Endpoint
      if (url.pathname === '/api/chat') {
        const recentTurns = Array.isArray(body.recentTurns)
          ? body.recentTurns.slice(-6)
          : [];

        const contents = [
          ...recentTurns.map((turn) => ({
            role: turn.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: String(turn.content || '') }],
          })),
          {
            role: 'user',
            parts: [{ text: String(body.userText || '') }],
          },
        ];

        const systemInstruction = buildSystemPrompt(body);
        const result = await callGemini({
          apiKey: env.GEMINI_API_KEY,
          model,
          systemInstruction,
          contents,
        });

        return jsonResponse(
          {
            reply: result.reply || '',
            romanHelp: result.romanHelp || '',
            correction: result.correction || '',
            whiteboardWord: result.whiteboardWord || '',
            whiteboardMeaning: result.whiteboardMeaning || '',
          },
          200,
          headers
        );
      }

      // 2. End-of-Session Diagnosis + Compact Memory Summary
      if (url.pathname === '/api/summarize') {
        const transcript = Array.isArray(body.turns)
          ? body.turns.map((t) => `${t.role}: ${t.content}`).join('\n')
          : '';

        const systemInstruction = [
          `You are Bolu AI's session evaluator.`,
          `Analyze this short spoken practice transcript in ${body.language || 'sindhi'}.`,
          `Return STRICT JSON only with:`,
          `{ "fluencyScore": number (0-100), "pronunciationScore": number (0-100), "strength": string, "weakness": string, "nextPlan": string, "memorySummary": string }`,
          `Keep memorySummary under 2 short sentences (for compact reuse next session). Write strength/weakness/nextPlan in simple Roman Urdu.`,
        ].join('\n');

        const result = await callGemini({
          apiKey: env.GEMINI_API_KEY,
          model,
          systemInstruction,
          contents: [{ role: 'user', parts: [{ text: transcript || 'No transcript.' }] }],
        });

        return jsonResponse(result, 200, headers);
      }

      return jsonResponse({ error: 'Not found' }, 404, headers);
    } catch (err) {
      return jsonResponse({ error: err?.message || 'Worker error' }, 500, headers);
    }
  },
};
