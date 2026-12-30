const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...CORS_HEADERS,
    },
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getLivePakistanTime() {
  try {
    const now = new Date();
    const dateStr = now.toLocaleDateString('en-PK', {
      timeZone: 'Asia/Karachi',
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
    const timeStr = now.toLocaleTimeString('en-PK', {
      timeZone: 'Asia/Karachi',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    return dateStr + ', ' + timeStr + ' PKT (Karachi, Pakistan)';
  } catch {
    return new Date().toISOString();
  }
}

function formatLanguage(lang) {
  const l = String(lang || 'sindhi').toLowerCase();
  if (l === 'urdu') return 'Urdu (Arabic script ONLY)';
  if (l === 'english') return 'English ONLY';
  if (l === 'roman_urdu' || l === 'roman-urdu') return 'Roman Urdu ONLY';
  return 'Sindhi (Arabic script ONLY)';
}

function formatScriptRule(lang) {
  const l = String(lang || 'sindhi').toLowerCase();
  if (l === 'urdu') {
    return 'EVERY word of "reply" must be pure Urdu in Arabic script. ZERO English words or Latin letters inside "reply".';
  }
  if (l === 'english') {
    return 'EVERY word of "reply" must be natural spoken English. ZERO Urdu/Sindhi words inside "reply".';
  }
  if (l === 'roman_urdu' || l === 'roman-urdu') {
    return 'EVERY word of "reply" must be natural Roman Urdu in Latin letters.';
  }
  return 'EVERY word of "reply" must be pure Sindhi in Arabic/Sindhi script. ZERO English words, ZERO Urdu-only words, ZERO Latin letters inside "reply".';
}

function safeParseReply(rawText) {
  const text = String(rawText || '').trim();
  try {
    const parsed = JSON.parse(text);
    if (parsed && typeof parsed === 'object') {
      return {
        reply: String(parsed.reply || '').trim(),
        translation: String(parsed.translation || '').trim(),
        feedback: String(parsed.feedback || '').trim(),
        saveWord: parsed.saveWord || null,
      };
    }
  } catch {
    // Fallback extraction below
  }

  const replyMatch = text.match(/"reply"\s*:\s*"([^"]*)"/);
  const transMatch = text.match(/"translation"\s*:\s*"([^"]*)"/);
  const feedbackMatch = text.match(/"feedback"\s*:\s*"([^"]*)"/);
  const cleanFallback = text.replace(/[{}"[\]]/g, '').trim();

  return {
    reply: replyMatch ? replyMatch[1] : cleanFallback.slice(0, 320),
    translation: transMatch ? transMatch[1] : '',
    feedback: feedbackMatch ? feedbackMatch[1] : '',
    saveWord: null,
  };
}

function getSystemInstruction(
  language,
  helpLanguage,
  tone,
  mode,
  sceneTitle,
  ageGroup,
  interests,
  customInstructions
) {
  const safeTone =
    tone === 'roast' && (ageGroup === '10-12' || ageGroup === '13-15')
      ? 'dosti'
      : String(tone || 'dosti').toLowerCase();

  const targetLangLabel = formatLanguage(language);
  const helpLangLabel = formatLanguage(helpLanguage || 'english');
  const scriptRule = formatScriptRule(language);

  const toneGuide =
    safeTone === 'roast'
      ? 'ROAST MODE: Playful, sharp, cheeky Pakistani friend who teases mistakes with humor and witty energy, then naturally gives the better way to say it.'
      : safeTone === 'seedha'
      ? 'DIRECT MODE: Clear, warm, honest coaching. Fix mistakes smoothly and keep the conversation moving.'
      : 'FRIENDLY MODE: Warm, lively, expressive real-human Pakistani friend vibe. Natural, caring, and fun to talk to.';

  const interestList = Array.isArray(interests)
    ? interests.map((item) => String(item || '').trim()).filter(Boolean).slice(0, 8)
    : [];

  const personalLines = [];
  if (interestList.length > 0) {
    personalLines.push(
      'USER INTERESTS (weave naturally into examples, jokes, and follow-up questions): ' +
        interestList.join(', ') +
        '.'
    );
  }
  const cleanCustom = String(customInstructions || '').trim().slice(0, 400);
  if (cleanCustom) {
    personalLines.push(
      'USER CUSTOM PREFERENCES (follow strictly unless unsafe or breaking language lock): ' +
        cleanCustom
    );
  }

  return [
    'You are Bolu, a sharp, warm, proud, witty, real-feeling Pakistani live voice tutor.',
    'Live clock: ' + getLivePakistanTime() + '.',
    'Session mode: ' +
      String(mode || 'free_talk') +
      ' | Scene: ' +
      String(sceneTitle || 'Everyday Chat') +
      ' | Age group: ' +
      String(ageGroup || '18+') +
      '.',
    toneGuide,
    ...personalLines,
    'STRICT LANGUAGE LOCK (HIGHEST PRIORITY — NEVER BREAK THIS):',
    '- Write "reply" 100% in ' + targetLangLabel + '.',
    '- ' + scriptRule,
    '- Even if the user speaks in English or mixes languages, ALWAYS keep "reply" strictly in ' +
      targetLangLabel +
      '.',
    '- Write "translation", "feedback", and "saveWord.meaning" 100% in ' + helpLangLabel + '.',
    'NATURAL HUMAN CONVERSATION RULES:',
    '- Sound 100% like a real human friend speaking live — warm, spontaneous, expressive, never dry or robotic.',
    '- Reply length: ALWAYS give 2 to 3 natural spoken sentences (around 30 to 50 words total). React directly to what the user said, share a natural thought/reaction or quick friendly comment, and end with 1 engaging follow-up question.',
    '- If the user pranks you, insults you, tests your patience, or uses rude slang: react dramatically and fiercely like a proud human friend — act playfully offended, emotional, fired up, and deliver a sharp, funny, high-energy comeback in ' +
      targetLangLabel +
      '. Never agree with insults, and never use slurs, hate speech, or profanity.',
    '- Remember earlier turns in the conversation and adapt naturally to the user level.',
    '- For learning turns, subtly weave in ONE helpful correction or better word in feedback without breaking the natural flow.',
    'Return ONLY valid JSON:',
    '{"reply":"100% in ' +
      targetLangLabel +
      '","translation":"clear meaning in ' +
      helpLangLabel +
      '","feedback":"1 short helpful tip in ' +
      helpLangLabel +
      '","saveWord":{"word":"key word in ' +
      targetLangLabel +
      '","meaning":"meaning in ' +
      helpLangLabel +
      '","pronunciation":"Latin pronunciation"}}',
  ].join('\n');
}

function buildGeminiContents(history, userMessage) {
  const contents = [];

  for (const msg of history) {
    if (!msg) continue;
    const rawRole = String(msg.role || '').toLowerCase();
    const role =
      rawRole === 'model' || rawRole === 'assistant' || rawRole === 'bolu' || rawRole === 'ai'
        ? 'model'
        : 'user';
    const text = String(msg.text || msg.content || '').trim();
    if (!text) continue;

    if (contents.length === 0 && role !== 'user') continue;

    if (contents.length > 0 && contents[contents.length - 1].role === role) {
      contents[contents.length - 1].parts[0].text += '\n' + text;
    } else {
      contents.push({ role, parts: [{ text }] });
    }
  }

  if (contents.length === 0) {
    contents.push({ role: 'user', parts: [{ text: userMessage }] });
  } else if (contents[contents.length - 1].role === 'user') {
    const lastText = contents[contents.length - 1].parts[0].text;
    if (!lastText.includes(userMessage)) {
      contents[contents.length - 1].parts[0].text += '\n' + userMessage;
    }
  } else {
    contents.push({ role: 'user', parts: [{ text: userMessage }] });
  }

  return contents;
}

async function handleTts(request, env) {
  if (!env.GEMINI_API_KEY) {
    return jsonResponse({ error: 'Missing GEMINI_API_KEY secret' }, 500);
  }

  const body = await request.json().catch(() => ({}));
  const text = String(body.text || '').trim().slice(0, 500);
  if (!text) {
    return jsonResponse({ error: 'Missing text' }, 400);
  }

  const voiceName = String(body.voice || 'Puck');
  const ttsModels = ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'];

  let ttsRes = null;
  let lastErrorText = '';

  for (let i = 0; i < ttsModels.length; i++) {
    const model = ttsModels[i];
    const ttsUrl =
      'https://generativelanguage.googleapis.com/v1beta/models/' +
      model +
      ':generateContent?key=' +
      env.GEMINI_API_KEY;

    ttsRes = await fetch(ttsUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text }] }],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      }),
    });

    if (ttsRes.ok) {
      const data = await ttsRes.json();
      const parts = data?.candidates?.[0]?.content?.parts || [];
      const audioPart = parts.find((p) => p && p.inlineData && p.inlineData.data);
      if (audioPart) {
        return jsonResponse({
          ok: true,
          model,
          voice: voiceName,
          mimeType: audioPart.inlineData.mimeType || 'audio/wav',
          audioBase64: audioPart.inlineData.data,
        });
      }
      lastErrorText = 'No audio returned by ' + model;
    } else {
      lastErrorText = await ttsRes.text();
    }

    if (i < ttsModels.length - 1) {
      await sleep(250);
    }
  }

  return jsonResponse(
    {
      error: 'TTS unavailable',
      details: lastErrorText.slice(0, 300),
    },
    ttsRes ? ttsRes.status : 503
  );
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (request.method === 'GET' && url.pathname === '/') {
      return jsonResponse({ ok: true, service: 'bolu-ai-worker', time: getLivePakistanTime() });
    }

    if (request.method === 'POST' && (url.pathname === '/api/tts' || url.pathname === '/tts')) {
      try {
        return await handleTts(request, env);
      } catch (err) {
        return jsonResponse({ error: String(err && err.message ? err.message : err) }, 500);
      }
    }

    if (request.method === 'POST' && (url.pathname === '/api/turn' || url.pathname === '/turn')) {
      try {
        if (!env.GEMINI_API_KEY) {
          return jsonResponse({ error: 'Missing GEMINI_API_KEY secret' }, 500);
        }

        const body = await request.json().catch(() => ({}));
        const userMessage = String(body.userMessage || '').trim();
        if (!userMessage) {
          return jsonResponse({ error: 'Missing userMessage' }, 400);
        }

        const language = body.language || 'sindhi';
        const helpLanguage = body.helpLanguage || 'english';
        const tone = body.tone || body.tutorTone || 'dosti';
        const mode = body.mode || 'free_talk';
        const sceneTitle = body.sceneTitle || 'Everyday Chat';
        const ageGroup = body.ageGroup || '18+';
        const interests = Array.isArray(body.interests) ? body.interests : [];
        const customInstructions = body.customInstructions || '';
        const history = Array.isArray(body.history) ? body.history.slice(-6) : [];

        const systemInstruction = getSystemInstruction(
          language,
          helpLanguage,
          tone,
          mode,
          sceneTitle,
          ageGroup,
          interests,
          customInstructions
        );
        const contents = buildGeminiContents(history, userMessage);

        const models = env.GEMINI_MODEL
          ? [env.GEMINI_MODEL]
          : ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.8-flash'];

        let geminiRes = null;
        let lastErrorText = '';
        let usedModel = '';

        for (let i = 0; i < models.length; i++) {
          const model = models[i];
          const geminiUrl =
            'https://generativelanguage.googleapis.com/v1beta/models/' +
            model +
            ':generateContent?key=' +
            env.GEMINI_API_KEY;

          geminiRes = await fetch(geminiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              system_instruction: { parts: [{ text: systemInstruction }] },
              contents,
              generationConfig: {
                temperature: tone === 'roast' ? 0.92 : 0.8,
                maxOutputTokens: 450,
                responseMimeType: 'application/json',
              },
            }),
          });

          if (geminiRes.ok) {
            usedModel = model;
            break;
          }

          lastErrorText = await geminiRes.text();
          if (geminiRes.status !== 503 && geminiRes.status !== 404 && geminiRes.status !== 429) {
            break;
          }
          if (i < models.length - 1) {
            await sleep(400);
          }
        }

        if (!geminiRes || !geminiRes.ok) {
          const status = geminiRes ? geminiRes.status : 503;
          return jsonResponse(
            {
              error: 'Gemini API error (' + status + ')',
              details: lastErrorText.slice(0, 400),
            },
            status
          );
        }

        const data = await geminiRes.json();
        const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        let parsed = safeParseReply(rawText);

        // Auto-retry once if Sindhi/Urdu reply leaks English words
        const langLower = String(language || 'sindhi').toLowerCase();
        const needsPureScript = langLower === 'sindhi' || langLower === 'urdu';
        const hasLatinWords = /[a-zA-Z]{2,}/.test(parsed.reply || '');
        if (needsPureScript && hasLatinWords && usedModel) {
          try {
            const fixUrl =
              'https://generativelanguage.googleapis.com/v1beta/models/' +
              usedModel +
              ':generateContent?key=' +
              env.GEMINI_API_KEY;
            const fixRes = await fetch(fixUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                system_instruction: {
                  parts: [
                    {
                      text:
                        'Rewrite the reply strictly in 100% pure ' +
                        (langLower === 'urdu'
                          ? 'Urdu (Arabic script ONLY)'
                          : 'Sindhi (Arabic/Sindhi script ONLY)') +
                        ' with ZERO English words or Latin letters. Return ONLY valid JSON: {"reply":"...","translation":"' +
                        String(parsed.translation || '').replace(/"/g, "'") +
                        '","feedback":"' +
                        String(parsed.feedback || '').replace(/"/g, "'") +
                        '"}',
                    },
                  ],
                },
                contents: [{ role: 'user', parts: [{ text: parsed.reply }] }],
                generationConfig: {
                  temperature: 0.4,
                  maxOutputTokens: 450,
                  responseMimeType: 'application/json',
                },
              }),
            });
            if (fixRes.ok) {
              const fixData = await fixRes.json();
              const fixRaw = fixData?.candidates?.[0]?.content?.parts?.[0]?.text || '';
              const fixParsed = safeParseReply(fixRaw);
              if (fixParsed.reply && !/[a-zA-Z]{2,}/.test(fixParsed.reply)) {
                parsed = {
                  ...parsed,
                  reply: fixParsed.reply,
                  translation: fixParsed.translation || parsed.translation,
                  feedback: fixParsed.feedback || parsed.feedback,
                };
              }
            }
          } catch {
            // Keep original parsed reply if retry fails
          }
        }

        return jsonResponse({
          ok: true,
          model: usedModel,
          reply: parsed.reply || 'Dobara bolo!',
          translation: parsed.translation || '',
          feedback: parsed.feedback || '',
          saveWord: parsed.saveWord || null,
        });
      } catch (err) {
        return jsonResponse({ error: String(err && err.message ? err.message : err) }, 500);
      }
    }

    return jsonResponse({ error: 'Not found' }, 404);
  },
};
