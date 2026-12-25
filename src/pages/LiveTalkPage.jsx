import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { supabase } from '../lib/supabase.js';
import { sendTurnToBolu, summarizeSessionWithBolu } from '../lib/boluApi.js';
import { MicIcon } from '../components/Icons.jsx';

const LANG_SPEECH_CODE = {
  sindhi: 'sd-PK',
  urdu: 'ur-PK',
  english: 'en-PK',
};

const DAILY_MAX_TURNS = 30;

export default function LiveTalkPage() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const { user, profile, isSupabaseConfigured } = useAuth();

  const language = state?.language || profile?.primary_language || 'sindhi';
  const mode = state?.mode || 'auto';
  const sceneId = state?.sceneId || 'sukkur-bazaar';
  const sceneTitle = state?.sceneTitle || 'Sukkur ke bazaar mein';

  const isRtl = language === 'sindhi' || language === 'urdu';

  const [orbState, setOrbState] = useState('idle'); // idle | listening | thinking | speaking
  const [aiText, setAiText] = useState(
    language === 'urdu'
      ? 'آپ کا نام کیا ہے؟'
      : language === 'english'
        ? 'How are you doing today?'
        : 'توهان جو نالو ڇا آهي؟'
  );
  const [romanHelp, setRomanHelp] = useState(
    language === 'english' ? '' : '"Aap ka naam kya hai?"'
  );
  const [correction, setCorrection] = useState('');
  const [whiteboard, setWhiteboard] = useState({
    word: language === 'english' ? 'greeting' : 'چانهه',
    meaning: language === 'english' ? 'salaam / mulaqat' : 'chai',
  });
  const [turns, setTurns] = useState([]);
  const [typedInput, setTypedInput] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [wordSaved, setWordSaved] = useState(false);
  const [ending, setEnding] = useState(false);
  const [limitReached, setLimitReached] = useState(false);

  const startedAtRef = useRef(Date.now());
  const recognitionRef = useRef(null);
  const sessionIdRef = useRef(null);

  useEffect(() => {
    // Check basic daily turn limit if Supabase is configured
    async function initSession() {
      if (!isSupabaseConfigured || !user) return;
      const today = new Date().toISOString().slice(0, 10);
      const { data: stats } = await supabase
        .from('daily_stats')
        .select('user_turns_used')
        .eq('user_id', user.id)
        .eq('stat_date', today)
        .maybeSingle();

      if ((stats?.user_turns_used || 0) >= DAILY_MAX_TURNS) {
        setLimitReached(true);
        return;
      }

      const { data: created } = await supabase
        .from('sessions')
        .insert({
          user_id: user.id,
          language,
          mode,
          scene_slug: sceneId,
          scene_title: sceneTitle,
        })
        .select('id')
        .single();
      if (created?.id) sessionIdRef.current = created.id;
    }

    initSession();
    return () => {
      try {
        window.speechSynthesis?.cancel();
        recognitionRef.current?.stop();
      } catch (_) {}
    };
  }, [isSupabaseConfigured, user, language, mode, sceneId, sceneTitle]);

  function speakText(text) {
    if (!('speechSynthesis' in window) || !text) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = LANG_SPEECH_CODE[language] || 'en-US';
      utter.rate = 0.95;
      utter.onstart = () => setOrbState('speaking');
      utter.onend = () => setOrbState('idle');
      utter.onerror = () => setOrbState('idle');
      window.speechSynthesis.speak(utter);
    } catch (_) {
      setOrbState('idle');
    }
  }

  async function processUserText(rawText) {
    const clean = rawText.trim();
    if (!clean || orbState === 'thinking' || limitReached) return;

    setStatusNote('');
    setWordSaved(false);
    setOrbState('thinking');

    const nextTurns = [...turns, { role: 'user', content: clean }];
    setTurns(nextTurns);

    try {
      // Load compact memory summary (never full old chats)
      let memorySummary = '';
      if (isSupabaseConfigured && user && profile?.memory_enabled !== false) {
        const { data: lastSession } = await supabase
          .from('sessions')
          .select('memory_summary')
          .eq('user_id', user.id)
          .not('memory_summary', 'is', null)
          .order('started_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        memorySummary = lastSession?.memory_summary || '';
      }

      const result = await sendTurnToBolu({
        language,
        mode,
        tone: profile?.tutor_tone || 'dosti',
        sceneTitle,
        memorySummary,
        interests: profile?.interests || [],
        customInstructions: profile?.custom_instructions || '',
        recentTurns: turns.slice(-6),
        userText: clean,
        isMinor: Boolean(profile?.is_minor),
      });

      setAiText(result.reply || '');
      setRomanHelp(result.romanHelp || '');
      setCorrection(result.correction || '');
      if (result.whiteboardWord) {
        setWhiteboard({
          word: result.whiteboardWord,
          meaning: result.whiteboardMeaning || '',
        });
      }

      setTurns((prev) => [...prev, { role: 'assistant', content: result.reply || '' }]);

      // Store text only (never audio) in Supabase
      if (isSupabaseConfigured && user && sessionIdRef.current) {
        await supabase.from('messages').insert([
          {
            session_id: sessionIdRef.current,
            user_id: user.id,
            role: 'user',
            content: clean,
          },
          {
            session_id: sessionIdRef.current,
            user_id: user.id,
            role: 'assistant',
            content: result.reply || '',
            roman_help: result.romanHelp || null,
            correction_text: result.correction || null,
          },
        ]);
      }

      setOrbState('idle');
      speakText(result.reply || '');
    } catch (err) {
      setOrbState('idle');
      setStatusNote(err?.message || 'Jawab nahi aa saka. Dobara try karein.');
    }
  }

  function startListening() {
    if (limitReached) return;
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setStatusNote('Is browser mein voice input supported nahi — neeche text likh kar bhejein.');
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = LANG_SPEECH_CODE[language] || 'ur-PK';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        setOrbState('listening');
        setStatusNote('Sun raha hoon... boliye.');
      };

      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        setStatusNote('');
        if (transcript) {
          processUserText(transcript);
        } else {
          setOrbState('idle');
        }
      };

      recognition.onerror = () => {
        setOrbState('idle');
        setStatusNote('Awaaz saaf nahi mili ya mic permission band hai — text likh kar bhi practice kar sakte hain.');
      };

      recognition.onend = () => {
        setOrbState((prev) => (prev === 'listening' ? 'idle' : prev));
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (_) {
      setOrbState('idle');
      setStatusNote('Mic start nahi hua — text input use karein.');
    }
  }

  function stopListening() {
    try {
      recognitionRef.current?.stop();
    } catch (_) {}
  }

  async function saveWhiteboardWord() {
    if (!whiteboard.word || wordSaved) return;
    setWordSaved(true);
    if (isSupabaseConfigured && user) {
      await supabase.from('words').insert({
        user_id: user.id,
        language,
        word: whiteboard.word,
        meaning: whiteboard.meaning || 'saved word',
      });
    }
  }

  async function endSession() {
    setEnding(true);
    const durationSeconds = Math.max(10, Math.round((Date.now() - startedAtRef.current) / 1000));
    const userTurnsCount = turns.filter((t) => t.role === 'user').length;

    let summary = {
      fluencyScore: 76,
      pronunciationScore: 72,
      strength: 'Aap ne himmat se practice ki.',
      weakness: 'Thori aur rozana bolne ki mashq chahiye.',
      nextPlan: 'Kal 5 minute roleplay + 3 naye lafz.',
      memorySummary: `Practiced ${language} (${sceneTitle}).`,
    };

    try {
      summary = await summarizeSessionWithBolu({
        language,
        sceneTitle,
        turns,
      });
    } catch (_) {}

    if (isSupabaseConfigured && user && sessionIdRef.current) {
      await supabase
        .from('sessions')
        .update({
          duration_seconds: durationSeconds,
          user_turns: userTurnsCount,
          fluency_score: summary.fluencyScore,
          pronunciation_score: summary.pronunciationScore,
          diagnosis_strength: summary.strength,
          diagnosis_weakness: summary.weakness,
          next_plan: summary.nextPlan,
          memory_summary: summary.memorySummary,
          ended_at: new Date().toISOString(),
        })
        .eq('id', sessionIdRef.current);

      if (profile?.memory_enabled !== false && summary.memorySummary) {
        await supabase.from('memories').insert({
          user_id: user.id,
          content: summary.memorySummary,
          category: 'general',
        });
      }
    }

    setEnding(false);
    navigate('/review', {
      state: {
        summary,
        language,
        sceneTitle,
        newWordsCount: wordSaved ? 1 : 0,
      },
    });
  }

  const orbStateLabel =
    orbState === 'listening'
      ? 'SUN RAHA HOON'
      : orbState === 'thinking'
        ? 'SOCH RAHA HOON'
        : orbState === 'speaking'
          ? 'BOL RAHA HOON'
          : `LIVE • ${language.toUpperCase()} • ${mode.toUpperCase()}`;

  return (
    <main className="app-shell" style={{ justifyContent: 'space-between', gap: 12 }}>
      {/* Top Status Strip */}
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span className="micro-label">{orbStateLabel}</span>
        <button
          type="button"
          onClick={endSession}
          disabled={ending}
          style={{
            minHeight: 40,
            padding: '0 14px',
            borderRadius: 9999,
            border: '1px solid var(--border-subtle)',
            background: 'var(--bg-surface)',
            fontSize: 13,
            color: 'var(--text-secondary)',
          }}
        >
          {ending ? 'Saving...' : 'End & Jaiza'}
        </button>
      </header>

      {limitReached ? (
        <div className="card-luxury" style={{ textAlign: 'center', margin: 'auto 0' }}>
          <div className="micro-label" style={{ color: 'var(--warning)' }}>Daily Limit</div>
          <h1 className="font-display" style={{ fontSize: 32, margin: '8px 0' }}>
            Aaj ki limit poori ho gayi
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>
            Free limit: 30 turns rozana. Kal wapas aa kar continue karein — tab tak Progress mein saved words revise kar lein.
          </p>
          <button type="button" className="btn-primary" onClick={() => navigate('/progress')}>
            Open Progress
          </button>
        </div>
      ) : (
        <>
          {/* Voice Orb */}
          <div style={{ marginTop: 4 }}>
            <div className="voice-orb-wrap">
              <div
                className="voice-orb-ring"
                style={{
                  borderColor:
                    orbState === 'listening'
                      ? 'var(--accent-primary)'
                      : orbState === 'thinking'
                        ? 'var(--accent-bronze)'
                        : 'var(--border-luxury)',
                }}
              />
              <div
                className="voice-orb"
                style={{
                  transform:
                    orbState === 'listening'
                      ? 'scale(1.06)'
                      : orbState === 'speaking'
                        ? 'scale(1.03)'
                        : 'scale(1)',
                  transition: 'transform 250ms var(--ease-calm)',
                }}
              />
            </div>

            {/* AI Prompt Prose (clean on #130E16, no heavy box) */}
            <div style={{ textAlign: 'center', padding: '4px 6px 0' }}>
              <p
                className={isRtl ? 'rtl-script' : ''}
                style={{
                  margin: 0,
                  fontSize: isRtl ? 26 : 20,
                  textAlign: 'center',
                  color: 'var(--text-primary)',
                }}
              >
                {aiText}
              </p>
              {romanHelp && (
                <p style={{ margin: '6px 0 0', fontSize: 14, color: 'var(--text-secondary)' }}>
                  {romanHelp}
                </p>
              )}
            </div>
          </div>

          {/* Champagne Whiteboard Card */}
          <section
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--accent-primary-ink)',
              borderRadius: 20,
              padding: '16px 18px',
              textAlign: 'center',
              boxShadow: 'var(--shadow-soft)',
            }}
          >
            <div
              className={isRtl ? 'rtl-script' : ''}
              style={{
                fontSize: isRtl ? 30 : 24,
                fontWeight: 600,
                textAlign: 'center',
                lineHeight: 1.4,
              }}
            >
              {whiteboard.word}
            </div>
            <div style={{ fontSize: 14, marginTop: 4, opacity: 0.85 }}>
              Matlab: {whiteboard.meaning}
            </div>
            <button
              type="button"
              onClick={saveWhiteboardWord}
              style={{
                marginTop: 10,
                minHeight: 36,
                padding: '0 14px',
                borderRadius: 9999,
                border: '1px solid rgba(19,14,22,0.22)',
                background: wordSaved ? '#130E16' : 'transparent',
                color: wordSaved ? '#E6D5B8' : '#130E16',
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              {wordSaved ? 'Saved ✓' : '+ Save Word'}
            </button>
          </section>

          {/* Subtle Correction Card */}
          {correction && (
            <section
              className="card-surface"
              style={{
                borderLeft: '3px solid var(--accent-bronze)',
                padding: '12px 14px',
              }}
            >
              <div className="micro-label" style={{ marginBottom: 4 }}>
                Chhoti si tasheeh
              </div>
              <p style={{ margin: 0, fontSize: 14, color: 'var(--text-primary)' }}>
                {correction}
              </p>
            </section>
          )}

          {statusNote && (
            <p style={{ margin: 0, textAlign: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
              {statusNote}
            </p>
          )}

          {/* Bottom Hold-to-Speak Mic + Text Fallback */}
          <footer style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <button
                type="button"
                aria-label="Hold to speak"
                onPointerDown={startListening}
                onPointerUp={stopListening}
                onPointerLeave={stopListening}
                style={{
                  width: 68,
                  height: 68,
                  borderRadius: '50%',
                  border: '1px solid var(--border-strong)',
                  background:
                    orbState === 'listening' ? 'var(--accent-bronze)' : 'var(--accent-primary)',
                  color: 'var(--accent-primary-ink)',
                  display: 'grid',
                  placeItems: 'center',
                  boxShadow: 'var(--shadow-orb)',
                }}
              >
                <MicIcon size={26} />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const value = typedInput;
                setTypedInput('');
                processUserText(value);
              }}
              style={{ display: 'flex', gap: 8 }}
            >
              <input
                type="text"
                value={typedInput}
                onChange={(e) => setTypedInput(e.target.value)}
                placeholder="Ya yahan likh kar bhejein..."
                className="glass-panel"
                style={{
                  flex: 1,
                  minHeight: 46,
                  padding: '0 14px',
                  borderRadius: 9999,
                  fontSize: 14,
                  outline: 'none',
                }}
              />
              <button
                type="submit"
                disabled={orbState === 'thinking'}
                style={{
                  minHeight: 46,
                  padding: '0 18px',
                  borderRadius: 9999,
                  border: 'none',
                  background: 'var(--accent-primary)',
                  color: 'var(--accent-primary-ink)',
                  fontWeight: 600,
                  fontSize: 14,
                }}
              >
                Send
              </button>
            </form>
          </footer>
        </>
      )}
    </main>
  );
}
