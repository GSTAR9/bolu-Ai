// Frontend client for the Bolu AI Cloudflare Worker (Step 5)
// The frontend NEVER holds any AI API key — it only talks to VITE_WORKER_URL.

const WORKER_URL = import.meta.env.VITE_WORKER_URL;

export const isWorkerConfigured = Boolean(WORKER_URL);

export async function sendTurnToBolu(payload) {
  if (!isWorkerConfigured) {
    // Graceful local preview fallback before Worker deploy
    return {
      reply:
        payload.language === 'urdu'
          ? 'بہت خوب! یہ لوکل پریویو ہے — ورکر کنیکٹ ہونے کے بعد لائیو جواب آئے گا۔'
          : payload.language === 'english'
            ? 'Great try! This is a local preview — live AI replies start once your Worker is deployed.'
            : ' تمام سٺو! هي لوڪل پريويو آهي — ورڪر لڳڻ کان پوءِ لائيو جواب ايندو.',
      romanHelp: 'Demo mode: live AI Worker abhi connect nahi hua.',
      correction: '',
      whiteboardWord: payload.language === 'english' ? 'practice' : 'چانهه',
      whiteboardMeaning: payload.language === 'english' ? 'rozana mashq' : 'chai',
    };
  }

  const res = await fetch(`${WORKER_URL.replace(/\/$/, '')}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    throw new Error(`Worker chat failed (${res.status})`);
  }
  return res.json();
}

export async function summarizeSessionWithBolu(payload) {
  if (!isWorkerConfigured) {
    return {
      fluencyScore: 76,
      pronunciationScore: 72,
      strength: 'Aap ne bilkul himmat se bolna shuru kiya.',
      weakness: 'Past tense wale sentences ki thori aur mashq chahiye.',
      nextPlan: 'Kal 5 minute short roleplay + 3 naye lafz.',
      memorySummary: `Practiced ${payload.language} in ${payload.sceneTitle || 'daily chat'}. Focus on short natural sentences next time.`,
    };
  }

  const res = await fetch(`${WORKER_URL.replace(/\/$/, '')}/api/summarize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    throw new Error(`Worker summarize failed (${res.status})`);
  }
  return res.json();
}
