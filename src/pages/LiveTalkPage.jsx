import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { supabase } from '../lib/supabase.js';

const DEFAULT_WORKER_URL = 'https://bolu-ai-worker.tera-personal11.workers.dev';
const MAX_TURNS = 15;
const TTS_VOICE = 'Puck';
const SILENCE_SEND_MS = 1800;

function getSpeechLang(lang) {
  if (lang === 'urdu') return 'ur-PK';
  if (lang === 'sindhi') return 'ur-PK';
  return 'en-US';
}

function getLangLabel(lang) {
  if (lang === 'urdu') return 'Urdu';
  if (lang === 'english') return 'English';
  return 'Sindhi';
}

function base64ToBlobUrl(base64, mimeType) {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType || 'audio/wav' });
  return URL.createObjectURL(blob);
}

function pickFallbackVoice(voices, langCode) {
  if (!Array.isArray(voices) || voices.length === 0) return null;

  const baseLang = langCode.split('-')[0].toLowerCase();
  const maleHints = [
    'male', 'boy', 'man', 'david', 'mark', 'daniel', 'alex',
    'google uk english male', 'google us english', 'microsoft rishi', 'salman',
    'asad', 'madhur', 'hemant', 'prabhat', 'ravi', 'guy', 'christopher', 'andrew',
  ];
  const femaleHints = [
    'female', 'woman', 'girl', 'zira', 'samantha', 'victoria', 'karen',
    'susan', 'linda', 'aria', 'jenny', 'swara', 'neerja', 'heera', 'kalpana', 'uzma',
  ];

  const isMale = (v) => {
    const name = `${v.name} ${v.voiceURI}`.toLowerCase();
    if (femaleHints.some((h) => name.includes(h))) return false;
    return maleHints.some((h) => name.includes(h));
  };

  const sameLang = voices.filter((v) => v.lang && v.lang.toLowerCase().startsWith(baseLang));
  const englishVoices = voices.filter((v) => v.lang && v.lang.toLowerCase().startsWith('en'));

  return sameLang.find(isMale) || sameLang[0] || englishVoices.find(isMale) || englishVoices[0] || voices[0] || null;
}

function getInitialGreeting(lang, sceneTitle) {
  if (lang === 'urdu') {
    return {
      reply: 'السلام علیکم! آج ہم کیا مشق کریں؟',
      romanHelp: `Assalam-o-Alaikum! Ready to practice ${sceneTitle}?`,
      whiteboard: { word: 'خوش آمدید', roman: 'Khush aamdeed', meaning: 'Welcome' },
      correction: '',
    };
  }
  if (lang === 'english') {
    return {
      reply: `Hello! Ready to practice ${sceneTitle}? Tell me how your day is going.`,
      romanHelp: 'Tap the mic and reply in one natural sentence.',
      whiteboard: { word: 'Welcome', roman: 'Wel-come', meaning: 'A friendly greeting' },
      correction: '',
    };
  }
  return {
    reply: 'اسلام عليڪم! توهان ڪيئن آهيو؟',
    romanHelp: 'Assalam-o-Alaikum! How are you? Tap the mic and answer.',
    whiteboard: { word: 'چانهه', roman: 'Chaanh', meaning: 'Tea' },
    correction: '',
  };
}

export default function LiveTalkPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, profile } = useAuth();

  const routeState = location.state || {};
  const language = routeState.language || profile?.primary_language || 'sindhi';
  const helpLanguage = profile?.help_language || 'english';
  const tutorTone = profile?.tutor_tone || 'dosti';
  const ageGroup = profile?.age_group || '18+';
  const mode = routeState.mode || 'auto';
  const sceneTitle = routeState.sceneTitle || 'Everyday Chat';
  const sceneSlug = routeState.sceneSlug || 'everyday-chat';

  const initial = getInitialGreeting(language, sceneTitle);

  const [mood, setMood] = useState('idle');
  const [caption, setCaption] = useState(initial.reply);
  const [subCaption, setSubCaption] = useState(initial.romanHelp);
  const [whiteboard, setWhiteboard] = useState(initial.whiteboard);
  const [correction, setCorrection] = useState('');
  const [captionsOn, setCaptionsOn] = useState(true);
  const [wbOpen, setWbOpen] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [typeOpen, setTypeOpen] = useState(false);
  const [typedText, setTypedText] = useState('');
  const [turnCount, setTurnCount] = useState(0);
  const [savedWordsCount, setSavedWordsCount] = useState(0);
  const [statusNote, setStatusNote] = useState('Tap mic to speak');
  const [wordSavedMsg, setWordSavedMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const historyRef = useRef([]);
  const recognitionRef = useRef(null);
  const silenceTimerRef = useRef(null);
  const autoListenTimerRef = useRef(null);
  const transcriptBufRef = useRef('');
  const finalBufRef = useRef('');
  const sentRef = useRef(false);
  const audioRef = useRef(null);
  const audioBlobUrlRef = useRef(null);
  const startedAtRef = useRef(Date.now());
  const isMountedRef = useRef(true);
  const voicesRef = useRef([]);
  const isMutedRef = useRef(false);
  const turnCountRef = useRef(0);
  const startListeningRef = useRef(() => {});

  const workerBase = (import.meta.env.VITE_WORKER_URL || DEFAULT_WORKER_URL).replace(/\/+$/, '');

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  useEffect(() => {
    turnCountRef.current = turnCount;
  }, [turnCount]);

  const clearTimers = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (autoListenTimerRef.current) {
      clearTimeout(autoListenTimerRef.current);
      autoListenTimerRef.current = null;
    }
  }, []);

  const stopRecognition = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop errors
    }
  }, []);

  const stopAllAudio = useCallback(() => {
    if (audioRef.current) {
      try {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      } catch {
        // Ignore audio stop errors
      }
      audioRef.current = null;
    }
    if (audioBlobUrlRef.current) {
      try {
        URL.revokeObjectURL(audioBlobUrlRef.current);
      } catch {
        // Ignore revoke errors
      }
      audioBlobUrlRef.current = null;
    }
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const scheduleAutoListen = useCallback(() => {
    if (!isMountedRef.current || isMutedRef.current || turnCountRef.current >= MAX_TURNS) {
      setMood('idle');
      setStatusNote(isMutedRef.current ? 'Mic muted' : 'Tap mic to speak');
      return;
    }
    setMood('idle');
    setStatusNote('Listening next...');
    if (autoListenTimerRef.current) clearTimeout(autoListenTimerRef.current);
    autoListenTimerRef.current = setTimeout(() => {
      if (isMountedRef.current && !isMutedRef.current) {
        startListeningRef.current();
      }
    }, 550);
  }, []);

  useEffect(() => {
    isMountedRef.current = true;

    const loadVoices = () => {
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        voicesRef.current = window.speechSynthesis.getVoices() || [];
      }
    };

    loadVoices();
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }

    return () => {
      isMountedRef.current = false;
      clearTimers();
      stopRecognition();
      stopAllAudio();
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.onvoiceschanged = null;
      }
    };
  }, [stopAllAudio, stopRecognition, clearTimers]);

  const speakBrowserFallback = useCallback(
    (primaryText, fallbackText = '', allowAutoListen = true) => {
      if (typeof window === 'undefined' || !window.speechSynthesis) {
        if (allowAutoListen) scheduleAutoListen();
        else {
          setMood('idle');
          setStatusNote(isMutedRef.current ? 'Mic muted' : 'Tap mic to speak');
        }
        return;
      }

      const cleanPrimary = String(primaryText || '').replace(/[*_#`~]+/g, '').trim();
      const cleanFallback = String(fallbackText || '').replace(/[*_#`~]+/g, '').trim();
      const textToRead = cleanPrimary || cleanFallback;
      if (!textToRead) {
        setMood('idle');
        setStatusNote(isMutedRef.current ? 'Mic muted' : 'Tap mic to speak');
        return;
      }

      try {
        const targetLang = getSpeechLang(language);
        const voices =
          voicesRef.current.length > 0 ? voicesRef.current : window.speechSynthesis.getVoices() || [];
        const hasLocalVoice =
          targetLang === 'en-US' ||
          voices.some((v) => v.lang && (v.lang.toLowerCase().startsWith('ur') || v.lang.toLowerCase().startsWith('hi')));

        const utter = new SpeechSynthesisUtterance(!hasLocalVoice && cleanFallback ? cleanFallback : textToRead);
const maleVoice =
      voices.find((v) => /asad|salman|madhur|rishi|prabhat|neeraj|hemant|daniel|alex|david|mark|google uk english male/i.test(v.name || '')) ||
      voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('ur') && !/uzma|gul|female|woman/i.test(v.name || '')) ||
      voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('hi') && !/swara|neerja|heera|kalpana|female|woman/i.test(v.name || '')) ||
      voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('en') && !/zira|samantha|hazel|susan|aria|jenny|female|woman/i.test(v.name || ''));
    const chosen = maleVoice || null;
        
        utter.lang = chosen?.lang || targetLang;
        if (chosen) utter.voice = chosen;
        utter.pitch = 1.0;
        utter.rate = 0.98;
        utter.volume = 1;

        utter.onstart = () => {
          if (!isMountedRef.current) return;
          setMood('speaking');
          setStatusNote('Speaking...');
        };
        utter.onend = () => {
          if (!isMountedRef.current) return;
          if (allowAutoListen) scheduleAutoListen();
          else {
            setMood('idle');
            setStatusNote(isMutedRef.current ? 'Mic muted' : 'Tap mic to speak');
          }
        };
        utter.onerror = () => {
          if (!isMountedRef.current) return;
          setMood('idle');
          setStatusNote(isMutedRef.current ? 'Mic muted' : 'Tap mic to speak');
        };

        window.speechSynthesis.speak(utter);
      } catch {
        setMood('idle');
        setStatusNote(isMutedRef.current ? 'Mic muted' : 'Tap mic to speak');
      }
    },
    [language, scheduleAutoListen]
  );

     const speakText = useCallback(
    async (primaryText, fallbackText = '', allowAutoListen = true) => {
      clearTimers();
      stopRecognition();
      stopAllAudio();

      const cleanText = String(primaryText || '').replace(/[*_#`~]+/g, '').trim();
      if (!cleanText) {
        setMood('idle');
        setStatusNote(isMutedRef.current ? 'Mic muted' : 'Tap mic to speak');
        return;
      }

      setStatusNote('Loading voice...');

      try {
        const res = await fetch(`${workerBase}/api/tts`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: cleanText, voice: TTS_VOICE }),
        });

        if (!res.ok) throw new Error(`TTS error (${res.status})`);

        const data = await res.json();
        if (!data?.audioBase64) throw new Error('No audio data');

        const blobUrl = base64ToBlobUrl(data.audioBase64, data.mimeType || 'audio/wav');
        audioBlobUrlRef.current = blobUrl;

        const audio = new Audio(blobUrl);
        audio.volume = 1;
        audio.preload = 'auto';
        audioRef.current = audio;

        audio.onplay = () => {
          if (!isMountedRef.current) return;
          setMood('speaking');
          setStatusNote('Speaking...');
        };
        audio.onended = () => {
          if (!isMountedRef.current) return;
          stopAllAudio();
          if (allowAutoListen) scheduleAutoListen();
          else {
            setMood('idle');
            setStatusNote(isMutedRef.current ? 'Mic muted' : 'Tap mic to speak');
          }
        };
        audio.onerror = () => {
          if (!isMountedRef.current) return;
          stopAllAudio();
          speakBrowserFallback(primaryText, fallbackText, allowAutoListen);
        };

        await audio.play();
      } catch (err) {
        if (!isMountedRef.current) return;
        speakBrowserFallback(primaryText, fallbackText, allowAutoListen);
      }
    },
    [workerBase, clearTimers, stopRecognition, stopAllAudio, speakBrowserFallback, scheduleAutoListen]
  );

  const sendToWorker = useCallback(
    async (spokenText) => {
      const cleaned = String(spokenText || '').trim();
      if (!cleaned) {
        setMood('idle');
        setStatusNote(isMutedRef.current ? 'Mic muted' : 'Tap mic to speak');
        return;
      }

      clearTimers();
      stopRecognition();
      
        if (!data?.audioBase64) throw new Error('No audio data');

        const blobUrl = base64ToBlobUrl(data.audioBase64, data.mimeType || 'audio/wav');
        audioBlobUrlRef.current = blobUrl;

        const audio = new Audio(blobUrl);
        audio.volume = 1;
        audio.preload = 'auto';
        audioRef.current = audio;

        audio.onplay = () => {
          if (!isMountedRef.current) return;
          setMood('speaking');
          setStatusNote('Speaking...');
        };
        audio.onended = () => {
          if (!isMountedRef.current) return;
          stopAllAudio();
          if (allowAutoListen) scheduleAutoListen();
                    else {
            setMood('idle');
            setStatusNote(isMutedRef.current ? 'Mic muted' : 'Tap mic to speak');
          }
        };
        audio.onerror = () => {
          if (!isMountedRef.current) return;
          stopAllAudio();
          speakBrowserFallback(primaryText, fallbackText, allowAutoListen);
        };

        await audio.play();
      } catch (err) {
        if (!isMountedRef.current) return;
        speakBrowserFallback(primaryText, fallbackText, allowAutoListen);
      }
    },
    

      clearTimers();
      stopRecognition();
      setMood('thinking');
      setStatusNote('Thinking...');
      setErrorMsg('');
      setSubCaption(`You: "${cleaned}"`);

      const nextHistory = [...historyRef.current, { role: 'user', text: cleaned }].slice(-6);
      historyRef.current = nextHistory;

      try {
        const res = await fetch(`${workerBase}/api/turn`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            language,
            helpLanguage,
            mode,
            sceneTitle,
            tone: tutorTone,
            tutorTone,
            ageGroup,
            customInstructions: profile?.custom_instructions || '',
            interests: Array.isArray(profile?.interests) ? profile.interests : [],
            userMessage: cleaned,
            history: nextHistory,
          }),
        });

        if (!res.ok) throw new Error(`Worker error (${res.status})`);

        const data = await res.json();
        const replyText =
          data.reply || data.tutorReply || data.text || data.message || 'Say that again!';
        const helpText = data.romanHelp || data.help || data.translation || '';
        const wb =
          data.whiteboard && data.whiteboard.word
            ? {
                word: data.whiteboard.word,
                roman: data.whiteboard.roman || '',
                meaning: data.whiteboard.meaning || '',
              }
            : data.saveWord && data.saveWord.word
              ? {
                  word: data.saveWord.word,
                  roman: data.saveWord.pronunciation || data.saveWord.roman || '',
                  meaning: data.saveWord.meaning || '',
                }
              : null;
        const fix = data.correction || data.feedback || data.tip || '';

        if (!isMountedRef.current) return;
        historyRef.current = [...historyRef.current, { role: 'model', text: replyText }].slice(-8);
        setCaption(replyText);
        setSubCaption(helpText);
        if (wb) setWhiteboard(wb);
        setCorrection(fix);
        setTurnCount((c) => Math.min(MAX_TURNS, c + 1));
        speakText(replyText, helpText, true);
      } catch (err) {
        if (!isMountedRef.current) return;
        setErrorMsg(err?.message || 'Could not reach live AI worker.');
        setMood('idle');
        setStatusNote('Tap mic to retry');
      }
    },
    [
      workerBase,
      language,
      helpLanguage,
      mode,
      sceneTitle,
      tutorTone,
      ageGroup,
      profile,
      speakText,
      clearTimers,
      stopRecognition,
    ]
  );

  const finalizeListening = useCallback(() => {
    clearTimers();
    if (sentRef.current) return;
    const text = transcriptBufRef.current.trim();
    sentRef.current = true;
    stopRecognition();
    if (text) {
      sendToWorker(text);
    } else if (isMountedRef.current) {
      setMood('idle');
      setStatusNote(isMutedRef.current ? 'Mic muted' : 'Tap mic to speak');
    }
  }, [clearTimers, sendToWorker, stopRecognition]);

  const startListening = useCallback(() => {
    if (typeof window === 'undefined' || isMutedRef.current) {
      setStatusNote('Mic muted');
      return;
    }

    stopAllAudio();
    clearTimers();

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setErrorMsg('Voice input needs Chrome or Edge on Android/Desktop.');
      return;
    }

    setErrorMsg('');
    transcriptBufRef.current = '';
    finalBufRef.current = '';
    sentRef.current = false;

    const recognition = new SpeechRecognition();
    recognition.lang = getSpeechLang(language);
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognitionRef.current = recognition;

    recognition.onstart = () => {
      if (!isMountedRef.current) return;
      setMood('listening');
      setStatusNote('Listening... (tap to send)');
    };

    recognition.onresult = (event) => {
      if (!isMountedRef.current || sentRef.current || isMutedRef.current) return;

      let interim = '';
      let finalChunk = finalBufRef.current;

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0]?.transcript || '';
        if (event.results[i].isFinal) {
          finalChunk += piece + ' ';
        } else {
          interim += piece;
        }
      }

      finalBufRef.current = finalChunk;
      const fullText = (finalChunk + interim).trim();
      transcriptBufRef.current = fullText;

      if (fullText) {
        setSubCaption(`You: "${fullText}"`);
        if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
        silenceTimerRef.current = setTimeout(() => {
          finalizeListening();
        }, SILENCE_SEND_MS);
      }
    };

    recognition.onerror = (event) => {
      if (!isMountedRef.current) return;
      if (event.error !== 'no-speech' && event.error !== 'aborted') {
        setErrorMsg(`Mic error: ${event.error}`);
      }
      if (!sentRef.current && transcriptBufRef.current.trim()) {
        finalizeListening();
      } else {
        clearTimers();
        setMood('idle');
        setStatusNote(isMutedRef.current ? 'Mic muted' : 'Tap mic to speak');
      }
    };

    recognition.onend = () => {
      if (!isMountedRef.current || sentRef.current) return;
      if (transcriptBufRef.current.trim()) {
        finalizeListening();
      } else {
        clearTimers();
        setMood('idle');
        setStatusNote(isMutedRef.current ? 'Mic muted' : 'Tap mic to speak');
      }
    };

    try {
      recognition.start();
    } catch {
      setMood('idle');
      setStatusNote('Tap mic to speak');
    }
  }, [language, stopAllAudio, clearTimers, finalizeListening]);

  useEffect(() => {
    startListeningRef.current = startListening;
  }, [startListening]);

  function handleMicTap() {
    if (isMuted) {
      setIsMuted(false);
      isMutedRef.current = false;
      startListening();
      return;
    }
    if (mood === 'listening') {
      finalizeListening();
      return;
    }
    startListening();
  }

  function handleToggleMute() {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    isMutedRef.current = nextMuted;
    if (nextMuted) {
      clearTimers();
      stopRecognition();
      if (mood === 'listening') {
        setMood('idle');
      }
      setStatusNote('Mic muted');
    } else if (mood === 'idle') {
      setStatusNote('Tap mic to speak');
    }
  }

  function handleReplayClick() {
    setErrorMsg('');
    speakText(caption, subCaption, false);
  }

  function handleSendTyped(e) {
    e.preventDefault();
    const msg = typedText.trim();
    if (!msg) return;
    setTypedText('');
    setTypeOpen(false);
    sendToWorker(msg);
  }

  async function handleSaveWord() {
    if (!whiteboard?.word) return;
    setWordSavedMsg('');
    try {
      if (user && supabase) {
        const { error: insertError } = await supabase.from('words').insert({
          user_id: user.id,
          language,
          word: whiteboard.word,
          roman: whiteboard.roman || '',
          meaning: whiteboard.meaning || '',
          example_sentence: caption || '',
          mastery: 20,
          review_count: 0,
        });
        if (insertError) throw insertError;
      }
      setSavedWordsCount((c) => c + 1);
      setWordSavedMsg('Saved!');
      setTimeout(() => setWordSavedMsg(''), 1800);
    } catch (err) {
      setErrorMsg(err?.message || 'Could not save word.');
    }
  }

  async function handleEndCall() {
    clearTimers();
    stopRecognition();
    stopAllAudio();

    const durationSeconds = Math.max(10, Math.round((Date.now() - startedAtRef.current) / 1000));
    const reviewState = {
      sceneTitle,
      language,
      mode,
      durationSeconds,
      userTurns: turnCount,
      newWordsCount: savedWordsCount,
      fluencyScore: Math.min(95, 68 + turnCount * 3),
      pronunciationScore: Math.min(92, 65 + turnCount * 3),
      strength: 'You practiced speaking aloud and stayed active throughout the call.',
      weakness: 'Keep practicing full sentences slowly for clearer rhythm.',
      nextPlan: 'Review your saved words in Flashcards before your next live call.',
    };

    if (user && supabase && turnCount > 0) {
      try {
        await supabase.from('sessions').insert({
          user_id: user.id,
          language,
          mode,
          scene_slug: sceneSlug,
          scene_title: sceneTitle,
          duration_seconds: durationSeconds,
          user_turns: turnCount,
          fluency_score: reviewState.fluencyScore,
          pronunciation_score: reviewState.pronunciationScore,
          new_words_count: savedWordsCount,
          diagnosis_strength: reviewState.strength,
          diagnosis_weakness: reviewState.weakness,
          next_plan: reviewState.nextPlan,
          ended_at: new Date().toISOString(),
        });
      } catch {
        // Navigate to review even if session save fails offline
      }
    }

    navigate('/review', { state: reviewState });
  }

  const isRtl = language === 'sindhi' || language === 'urdu';

  const creatureTransform =
    mood === 'listening'
      ? 'scale(1.08) translateY(-6px)'
      : mood === 'thinking'
        ? 'rotate(-5deg) translateX(-4px)'
        : mood === 'speaking'
          ? 'scale(1.05) rotate(2deg)'
          : 'scale(1)';

  const glowColor =
    mood === 'listening'
      ? 'radial-gradient(circle, rgba(127,200,169,0.34) 0%, rgba(127,200,169,0.08) 56%, transparent 74%)'
      : mood === 'speaking'
        ? 'radial-gradient(circle, rgba(230,213,184,0.44) 0%, rgba(166,124,82,0.16) 56%, transparent 74%)'
        : 'radial-gradient(circle, rgba(230,213,184,0.22) 0%, rgba(166,124,82,0.06) 56%, transparent 74%)';

  const mouthPath =
    mood === 'speaking'
      ? 'M70 98 Q80 112 90 98'
      : mood === 'thinking'
        ? 'M74 101 L86 101'
        : mood === 'listening'
          ? 'M73 100 Q80 107 87 100'
          : 'M72 99 Q80 105 88 99';

  const callBtnBase = {
    width: '52px',
    height: '52px',
    borderRadius: '50%',
    border: '1px solid var(--border-subtle)',
    backgroundColor: 'var(--bg-surface)',
    color: 'var(--text-primary)',
    display: 'grid',
    placeItems: 'center',
    cursor: 'pointer',
    transition: 'transform 180ms ease-out, background-color 180ms ease-out, border-color 180ms ease-out',
  };

  return (
    <main
      style={{
        minHeight: '100dvh',
        backgroundColor: 'var(--bg-base)',
        color: 'var(--text-primary)',
        padding: '20px 18px 28px',
        maxWidth: '480px',
        margin: '0 auto',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        boxSizing: 'border-box',
      }}
    >
      <style>{`
        @keyframes boluFloat {
          0%, 100% { transform: translateY(0) scale(1); }
          50% { transform: translateY(-7px) scale(1.03); }
        }
        @keyframes boluBlink {
          0%, 44%, 48%, 100% { transform: scaleY(1); }
          46% { transform: scaleY(0.12); }
        }
        @keyframes boluPulseRing {
          0% { transform: scale(0.92); opacity: 0.65; }
          100% { transform: scale(1.26); opacity: 0; }
        }
        .bolu-idle-float { animation: boluFloat 4.2s ease-in-out infinite; }
        .bolu-eye { transform-box: fill-box; transform-origin: center; animation: boluBlink 4.6s ease-in-out infinite; }
        .bolu-pulse-ring { animation: boluPulseRing 1.45s ease-out infinite; }
        @media (prefers-reduced-motion: reduce) {
          .bolu-idle-float, .bolu-eye, .bolu-pulse-ring { animation: none; }
        }
      `}</style>

      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
        <span style={{ fontFamily: "'Instrument Serif', 'Lora', serif", fontSize: '26px', color: 'var(--text-primary)' }}>
          Bolu
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span
            style={{
              fontSize: '12px',
              padding: '4px 12px',
              borderRadius: '999px',
              border: '1px solid var(--border-luxury)',
              color: 'var(--accent-primary)',
              backgroundColor: 'rgba(230, 213, 184, 0.08)',
            }}
          >
            {getLangLabel(language)} · {turnCount}/{MAX_TURNS}
          </span>
          <button
            type="button"
            aria-label="Toggle whiteboard"
            onClick={() => setWbOpen((v) => !v)}
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '999px',
              border: wbOpen ? '1px solid var(--accent-primary)' : '1px solid var(--border-subtle)',
              backgroundColor: wbOpen ? 'rgba(230,213,184,0.14)' : 'transparent',
              color: wbOpen ? 'var(--accent-primary)' : 'var(--text-secondary)',
              display: 'grid',
              placeItems: 'center',
              cursor: 'pointer',
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="4" width="18" height="12" rx="2" />
              <line x1="8" x2="16" y1="20" y2="20" />
              <line x1="12" x2="12" y1="16" y2="20" />
            </svg>
          </button>
        </div>
      </header>

      <section
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '18px',
          padding: '12px 0',
        }}
      >
        <div
          style={{
            fontFamily: "'IBM Plex Mono', monospace",
            fontSize: '11px',
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
            color: isMuted
              ? 'var(--warning)'
              : mood === 'listening'
                ? 'var(--success)'
                : 'var(--accent-primary)',
            border: '1px solid var(--border-luxury)',
            backgroundColor: 'var(--bg-surface)',
            padding: '5px 14px',
            borderRadius: '999px',
          }}
        >
          {statusNote}
        </div>

        <div
          role="button"
          tabIndex={0}
          aria-label="Tap to speak with Bolu"
          onClick={handleMicTap}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleMicTap();
            }
          }}
          style={{
            width: '212px',
            height: '212px',
            position: 'relative',
            display: 'grid',
            placeItems: 'center',
            cursor: 'pointer',
          }}
        >
          {(mood === 'speaking' || mood === 'listening') && (
            <div
              className="bolu-pulse-ring"
              style={{
                position: 'absolute',
                inset: '14px',
                borderRadius: '50%',
                border:
                  mood === 'listening'
                    ? '2px solid rgba(127,200,169,0.55)'
                    : '2px solid rgba(230,213,184,0.55)',
                pointerEvents: 'none',
              }}
            />
          )}
          <div
            style={{
              position: 'absolute',
              inset: '4px',
              borderRadius: '50%',
              background: glowColor,
              transition: 'all 280ms ease-out',
            }}
          />
          <svg
            className={mood === 'idle' ? 'bolu-idle-float' : ''}
            viewBox="0 0 160 160"
            width="162"
            height="162"
            style={{
              position: 'relative',
              zIndex: 2,
              transform: creatureTransform,
              transition: 'transform 260ms ease-out',
            }}
          >
            <defs>
              <radialGradient id="boluLiveGrad" cx="35%" cy="28%" r="72%">
                <stop offset="0%" stopColor="#F6E9D2" />
                <stop offset="38%" stopColor="#E6D5B8" />
                <stop offset="82%" stopColor="#A67C52" />
                <stop offset="100%" stopColor="#7B5738" />
              </radialGradient>
            </defs>
            <path
              d="M80 22 C112 22 134 45 137 78 C142 82 146 90 142 98 C139 104 134 106 130 107 C124 128 106 139 80 139 C54 139 36 128 30 107 C26 106 21 104 18 98 C14 90 18 82 23 78 C26 45 48 22 80 22 Z"
              fill="url(#boluLiveGrad)"
            />
            <ellipse cx="62" cy="48" rx="18" ry="10" transform="rotate(-18 62 48)" fill="rgba(255,255,255,0.28)" />
            <g transform={mood === 'thinking' ? 'translate(4, -4)' : mood === 'listening' ? 'translate(0, -3)' : 'translate(0, 0)'}>
              <rect className="bolu-eye" x="62" y="62" width="11" height="24" rx="5.5" fill="#130E16" />
              <rect className="bolu-eye" x="87" y="62" width="11" height="24" rx="5.5" fill="#130E16" />
            </g>
            <path
              d={mouthPath}
              stroke="#130E16"
              strokeWidth="3.5"
              strokeLinecap="round"
              fill="none"
              opacity={mood === 'idle' ? 0 : 0.85}
            />
          </svg>
        </div>

        {/* Live caption + dedicated Replay button */}
        <div
          style={{
            minHeight: '78px',
            width: '100%',
            maxWidth: '370px',
            textAlign: 'center',
            padding: '0 8px',
            opacity: captionsOn ? 1 : 0,
            transition: 'opacity 200ms ease-out',
          }}
        >
          <p
            dir={isRtl ? 'rtl' : 'ltr'}
            style={{
              margin: 0,
              fontFamily: isRtl ? "'Noto Naskh Arabic', serif" : "'Inter', sans-serif",
              fontSize: isRtl ? '20px' : '16px',
              lineHeight: isRtl ? 1.9 : 1.5,
              color: 'var(--text-primary)',
            }}
          >
            {caption}
          </p>
          {subCaption && (
            <p style={{ margin: '6px 0 0', fontSize: '12.5px', color: 'var(--text-muted)', lineHeight: 1.45 }}>
              {subCaption}
            </p>
          )}
          <button
            type="button"
            onClick={handleReplayClick}
            style={{
              marginTop: '10px',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--accent-primary)',
              border: '1px solid var(--border-luxury)',
              borderRadius: '999px',
              padding: '6px 14px',
              fontSize: '12px',
              fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            Replay voice
          </button>
        </div>

        {errorMsg && (
          <div
            style={{
              fontSize: '12px',
              color: 'var(--error)',
              border: '1px solid rgba(224,122,122,0.45)',
              backgroundColor: 'rgba(224,122,122,0.08)',
              padding: '8px 14px',
              borderRadius: '12px',
              maxWidth: '360px',
              textAlign: 'center',
            }}
          >
            {errorMsg}
          </div>
        )}
      </section>

      {wbOpen && whiteboard && (
        <section
          style={{
            backgroundColor: '#F6F1E9',
            color: '#130E16',
            borderRadius: '20px',
            padding: '16px',
            border: '1px solid var(--accent-bronze)',
            marginBottom: '12px',
            boxShadow: '0 14px 34px rgba(0,0,0,0.42)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
            <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: '10px', letterSpacing: '0.14em', textTransform: 'uppercase', color: '#6E5A46' }}>
              WHITEBOARD WORD
            </span>
            <button
              type="button"
              onClick={handleSaveWord}
              style={{
                backgroundColor: '#130E16',
                color: '#E6D5B8',
                border: 'none',
                borderRadius: '999px',
                padding: '6px 12px',
                fontSize: '12px',
                fontWeight: 500,
                cursor: 'pointer',
              }}
            >
              {wordSavedMsg || '+ Save word'}
            </button>
          </div>
          <div
            dir={isRtl ? 'rtl' : 'ltr'}
            style={{
              fontFamily: isRtl ? "'Noto Naskh Arabic', serif" : "'Inter', sans-serif",
              fontSize: isRtl ? '30px' : '24px',
              fontWeight: 700,
              lineHeight: isRtl ? 1.8 : 1.3,
              textAlign: isRtl ? 'right' : 'left',
              color: '#130E16',
            }}
          >
            {whiteboard.word}
          </div>
          <div style={{ fontSize: '13px', color: '#44372D', marginTop: '2px' }}>
            {whiteboard.roman ? `${whiteboard.roman} — ` : ''}
            {whiteboard.meaning}
          </div>
          {correction && (
            <div style={{ fontSize: '12px', color: '#6E5A46', marginTop: '8px', paddingTop: '8px', borderTop: '1px solid rgba(166,124,82,0.28)' }}>
              {correction}
            </div>
          )}
        </section>
      )}

      {typeOpen && (
        <form
          onSubmit={handleSendTyped}
          style={{
            display: 'flex',
            gap: '8px',
            marginBottom: '12px',
          }}
        >
          <input
            type="text"
            value={typedText}
            onChange={(e) => setTypedText(e.target.value)}
            placeholder="Type your message..."
            style={{
              flex: 1,
              height: '44px',
              borderRadius: '999px',
              border: '1px solid var(--border-luxury)',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-primary)',
              padding: '0 16px',
              fontSize: '14px',
              outline: 'none',
            }}
          />
          <button
            type="submit"
            style={{
              height: '44px',
              padding: '0 18px',
              borderRadius: '999px',
              border: 'none',
              backgroundColor: 'var(--accent-primary)',
              color: '#130E16',
              fontWeight: 600,
              fontSize: '13.5px',
              cursor: 'pointer',
            }}
          >
            Send
          </button>
        </form>
      )}

      <footer>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px' }}>
          <button
            type="button"
            aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
            onClick={handleToggleMute}
            style={{
              ...callBtnBase,
              borderColor: isMuted ? 'var(--warning)' : 'var(--border-subtle)',
              backgroundColor: isMuted ? 'rgba(229,185,118,0.18)' : 'var(--bg-surface)',
              color: isMuted ? 'var(--warning)' : 'var(--text-primary)',
            }}
          >
            {isMuted ? (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <line x1="2" x2="22" y1="2" y2="22" />
                <path d="M18.89 13.23A7.12 7.12 0 0 0 19 12v-2" />
                <path d="M5 10v2a7 7 0 0 0 12 5" />
                <path d="M15 9.34V5a3 3 0 0 0-5.68-1.33" />
                <path d="M9 9v3a3 3 0 0 0 5.12 2.12" />
                <line x1="12" x2="12" y1="19" y2="22" />
              </svg>
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                <line x1="12" x2="12" y1="19" y2="22" />
              </svg>
            )}
          </button>

          <button
            type="button"
            aria-label="Speak or send"
            onClick={handleMicTap}
            style={{
              ...callBtnBase,
              width: '58px',
              height: '58px',
              borderColor: isMuted
                ? 'var(--border-subtle)'
                : mood === 'listening'
                  ? 'var(--success)'
                  : 'var(--accent-primary)',
              backgroundColor: isMuted
                ? 'var(--bg-elevated)'
                : mood === 'listening'
                  ? 'var(--success)'
                  : 'var(--accent-primary)',
              color: isMuted ? 'var(--text-muted)' : '#130E16',
              transform: mood === 'listening' ? 'scale(1.08)' : 'scale(1)',
            }}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
              <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
              <line x1="12" x2="12" y1="19" y2="22" />
            </svg>
          </button>

          <button
            type="button"
            aria-label="Toggle typing input"
            onClick={() => setTypeOpen((v) => !v)}
            style={{
              ...callBtnBase,
              borderColor: typeOpen ? 'var(--accent-primary)' : 'var(--border-subtle)',
              backgroundColor: typeOpen ? 'rgba(230,213,184,0.16)' : 'var(--bg-surface)',
              color: typeOpen ? 'var(--accent-primary)' : 'var(--text-primary)',
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <rect x="2" y="4" width="20" height="16" rx="2" />
              <path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M7 16h10" />
            </svg>
          </button>

          <button
            type="button"
            aria-label="Toggle captions"
            onClick={() => setCaptionsOn((v) => !v)}
            style={{
              ...callBtnBase,
              borderColor: captionsOn ? 'var(--accent-primary)' : 'var(--border-subtle)',
              backgroundColor: captionsOn ? 'rgba(230,213,184,0.16)' : 'var(--bg-surface)',
              color: captionsOn ? 'var(--accent-primary)' : 'var(--text-primary)',
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <rect x="2" y="5" width="20" height="14" rx="2" />
              <path d="M10 10.5a2 2 0 1 0 0 3" />
              <path d="M17 10.5a2 2 0 1 0 0 3" />
            </svg>
          </button>

          <button
            type="button"
            aria-label="End live call"
            onClick={handleEndCall}
            style={{
              ...callBtnBase,
              borderColor: '#D95353',
              backgroundColor: '#D95353',
              color: '#FFFFFF',
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
      </footer>
    </main>
  );
}
