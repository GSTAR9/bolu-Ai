import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { supabase } from '../lib/supabase.js';

function formatDuration(seconds) {
  const total = Math.max(0, Number(seconds) || 0);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${secs}s`;
}

function languageLabel(lang) {
  if (lang === 'sindhi') return 'Sindhi';
  if (lang === 'urdu') return 'Urdu';
  if (lang === 'english') return 'English';
  return 'Sindhi';
}

export default function ReviewPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();

  const stateData = location.state || null;

  const [sessionData, setSessionData] = useState(() => {
    if (!stateData) return null;
    const d = stateData.diagnosis || {};
    return {
      scene_title: stateData.sceneTitle || 'Live Guftagu',
      language: stateData.language || 'sindhi',
      mode: stateData.mode || 'auto',
      duration_seconds: stateData.durationSeconds || 0,
      user_turns: stateData.userTurns || 0,
      fluency_score: stateData.fluencyScore ?? d.fluencyScore ?? 0,
      pronunciation_score: stateData.pronunciationScore ?? d.pronunciationScore ?? 0,
      new_words_count: stateData.newWordsCount ?? d.newWordsCount ?? 0,
      diagnosis_strength: stateData.strength || d.strength || '',
      diagnosis_weakness: stateData.weakness || d.weakness || '',
      next_plan: stateData.nextPlan || d.nextPlan || '',
      started_at: stateData.startedAt || new Date().toISOString(),
    };
  });

  const [loading, setLoading] = useState(!stateData);
  const [error, setError] = useState('');

  useEffect(() => {
    if (stateData) return;

    let cancelled = false;
    async function loadLatestSession() {
      if (!user || !supabase) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError('');
      try {
        const { data, error: fetchError } = await supabase
          .from('sessions')
          .select(
            'id, language, mode, scene_title, duration_seconds, user_turns, fluency_score, pronunciation_score, new_words_count, diagnosis_strength, diagnosis_weakness, next_plan, started_at, ended_at'
          )
          .eq('user_id', user.id)
          .order('started_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (fetchError) throw fetchError;
        if (!cancelled) setSessionData(data || null);
      } catch (err) {
        if (!cancelled) {
          setError(err?.message || 'Jaiza load nahi ho saka.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadLatestSession();
    return () => {
      cancelled = true;
    };
  }, [user, stateData]);

  const pageStyle = {
    minHeight: '100dvh',
    backgroundColor: 'var(--bg-base)',
    color: 'var(--text-primary)',
    padding: '24px 20px 108px',
    maxWidth: '480px',
    margin: '0 auto',
  };

  const microLabelStyle = {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: '11px',
    letterSpacing: '0.14em',
    textTransform: 'uppercase',
    color: 'var(--accent-primary)',
    marginBottom: '6px',
  };

  const cardStyle = {
    backgroundColor: 'var(--bg-surface)',
    border: '1px solid var(--border-subtle)',
    borderRadius: '18px',
    padding: '18px',
  };

  const buttonPrimary = {
    width: '100%',
    minHeight: '48px',
    borderRadius: '999px',
    border: 'none',
    backgroundColor: 'var(--accent-primary)',
    color: '#130E16',
    fontWeight: 600,
    fontSize: '15px',
    cursor: 'pointer',
  };

  const buttonSecondary = {
    width: '100%',
    minHeight: '48px',
    borderRadius: '999px',
    border: '1px solid var(--border-luxury)',
    backgroundColor: 'var(--bg-elevated)',
    color: 'var(--text-primary)',
    fontWeight: 500,
    fontSize: '14px',
    cursor: 'pointer',
  };

  if (loading) {
    return (
      <main style={pageStyle}>
        <p style={microLabelStyle}>SESSION JAIZA</p>
        <h1 style={{ fontFamily: "'Instrument Serif', 'Lora', serif", fontSize: '32px', fontWeight: 400, margin: '0 0 18px' }}>
          Jaiza tayar ho raha hai...
        </h1>
        <div style={{ ...cardStyle, color: 'var(--text-secondary)', fontSize: '14px' }}>
          Tumhari aakhri session ka report load kiya ja raha hai.
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main style={pageStyle}>
        <p style={microLabelStyle}>SESSION JAIZA</p>
        <h1 style={{ fontFamily: "'Instrument Serif', 'Lora', serif", fontSize: '32px', fontWeight: 400, margin: '0 0 18px' }}>
          Masla aa gaya
        </h1>
        <div style={{ ...cardStyle, borderColor: 'var(--error)', marginBottom: '16px', fontSize: '14px', color: 'var(--error)' }}>
          {error}
        </div>
        <button type="button" style={buttonPrimary} onClick={() => navigate('/home')}>
          Home wapas jao
        </button>
      </main>
    );
  }

  if (!sessionData) {
    return (
      <main style={pageStyle}>
        <p style={microLabelStyle}>SESSION JAIZA</p>
        <h1 style={{ fontFamily: "'Instrument Serif', 'Lora', serif", fontSize: '32px', fontWeight: 400, margin: '0 0 12px' }}>
          Abhi koi jaiza nahi
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '14px', lineHeight: 1.6, margin: '0 0 24px' }}>
          Pehli live bolne ki session mukammal karo, to Bolu tumhari rawani, talaffuz aur agla plan yahan dikhaye ga.
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <button type="button" style={buttonPrimary} onClick={() => navigate('/live')}>
            Pehli session shuru karo
          </button>
          <button type="button" style={buttonSecondary} onClick={() => navigate('/home')}>
            Home wapas jao
          </button>
        </div>
      </main>
    );
  }

  const fluency = Math.round(Number(sessionData.fluency_score) || 0);
  const pronunciation = Math.round(Number(sessionData.pronunciation_score) || 0);
  const newWords = Math.round(Number(sessionData.new_words_count) || 0);

  return (
    <main style={pageStyle}>
      <header style={{ marginBottom: '20px' }}>
        <p style={microLabelStyle}>SESSION JAIZA</p>
        <h1
          style={{
            fontFamily: "'Instrument Serif', 'Lora', serif",
            fontSize: '34px',
            fontWeight: 400,
            lineHeight: 1.15,
            margin: '0 0 10px',
          }}
        >
          Shabash, achi koshish!
        </h1>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
          <span
            style={{
              fontSize: '12px',
              color: 'var(--accent-primary)',
              border: '1px solid var(--border-luxury)',
              borderRadius: '999px',
              padding: '4px 10px',
              backgroundColor: 'var(--bg-surface)',
            }}
          >
            {languageLabel(sessionData.language)}
          </span>
          <span
            style={{
              fontSize: '12px',
              color: 'var(--text-secondary)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '999px',
              padding: '4px 10px',
              backgroundColor: 'var(--bg-surface)',
              textTransform: 'capitalize',
            }}
          >
            {sessionData.mode || 'auto'} mode
          </span>
          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            {formatDuration(sessionData.duration_seconds)} · {sessionData.user_turns || 0} baatein
          </span>
        </div>
        {sessionData.scene_title && (
          <p style={{ margin: '10px 0 0', fontSize: '14px', color: 'var(--text-secondary)' }}>
            Scene: {sessionData.scene_title}
          </p>
        )}
      </header>

      <section
        aria-label="Session scores"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: '10px',
          marginBottom: '18px',
        }}
      >
        <div style={{ ...cardStyle, padding: '14px 10px', textAlign: 'center' }}>
          <div style={{ fontSize: '26px', fontWeight: 600, color: 'var(--accent-primary)', lineHeight: 1.1 }}>
            {fluency}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '6px' }}>Rawani</div>
        </div>

        <div style={{ ...cardStyle, padding: '14px 10px', textAlign: 'center' }}>
          <div style={{ fontSize: '26px', fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.1 }}>
            {pronunciation}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '6px' }}>Talaffuz</div>
        </div>

        <div style={{ ...cardStyle, padding: '14px 10px', textAlign: 'center' }}>
          <div style={{ fontSize: '26px', fontWeight: 600, color: 'var(--success)', lineHeight: 1.1 }}>
            {newWords}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '6px' }}>Naye Lafz</div>
        </div>
      </section>

      <section style={{ ...cardStyle, marginBottom: '18px' }}>
        <p style={{ ...microLabelStyle, marginBottom: '12px' }}>BOLU KA DIAGNOSIS</p>

        <div style={{ borderLeft: '2px solid var(--success)', paddingLeft: '12px', marginBottom: '14px' }}>
          <div style={{ fontSize: '12px', color: 'var(--success)', marginBottom: '4px', fontWeight: 600 }}>
            Mazboot pehlu
          </div>
          <p style={{ margin: 0, fontSize: '14px', lineHeight: 1.55, color: 'var(--text-primary)' }}>
            {sessionData.diagnosis_strength || 'Tumne baat jaari rakhi aur naye jumle bolne ki himmat ki.'}
          </p>
        </div>

        <div style={{ borderLeft: '2px solid var(--warning)', paddingLeft: '12px', marginBottom: '14px' }}>
          <div style={{ fontSize: '12px', color: 'var(--warning)', marginBottom: '4px', fontWeight: 600 }}>
            Behtari ki gunjaish
          </div>
          <p style={{ margin: 0, fontSize: '14px', lineHeight: 1.55, color: 'var(--text-primary)' }}>
            {sessionData.diagnosis_weakness || 'Thoda aaram se aur saaf lehje mein jumla poora karne ki mashq karo.'}
          </p>
        </div>

        <div style={{ borderLeft: '2px solid var(--accent-primary)', paddingLeft: '12px' }}>
          <div style={{ fontSize: '12px', color: 'var(--accent-primary)', marginBottom: '4px', fontWeight: 600 }}>
            Agla plan
          </div>
          <p style={{ margin: 0, fontSize: '14px', lineHeight: 1.55, color: 'var(--text-secondary)' }}>
            {sessionData.next_plan || 'Agli session mein aaj ke naye lafzon ko chhote rozmarra ke jumlon mein istemal karo.'}
          </p>
        </div>
      </section>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <button type="button" style={buttonPrimary} onClick={() => navigate('/live')}>
          Agli session shuru karo
        </button>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
          <button type="button" style={buttonSecondary} onClick={() => navigate('/progress')}>
            Progress dekho
          </button>
          <button type="button" style={buttonSecondary} onClick={() => navigate('/home')}>
            Home
          </button>
        </div>
      </div>
    </main>
  );
}
