import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { supabase } from '../lib/supabase.js';

export default function FlashcardsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [words, setWords] = useState([]);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [reviewedCount, setReviewedCount] = useState(0);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadWords() {
      if (!user || !supabase) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError('');
      try {
        const { data, error: fetchError } = await supabase
          .from('words')
          .select('id, language, word, roman, meaning, example_sentence, mastery, review_count, next_review_at')
          .eq('user_id', user.id)
          .order('mastery', { ascending: true })
          .limit(25);

        if (fetchError) throw fetchError;
        if (!cancelled) {
          setWords(data || []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err?.message || 'Could not load your flashcards.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadWords();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const currentWord = words[index] || null;

  async function handleAnswer(mastered) {
    if (!currentWord || saving) return;
    setSaving(true);
    setError('');

    const prevMastery = Number(currentWord.mastery) || 0;
    const prevReviews = Number(currentWord.review_count) || 0;
    const nextMastery = mastered ? Math.min(100, prevMastery + 25) : Math.max(0, prevMastery);
    const daysAhead = mastered ? (nextMastery >= 80 ? 7 : 3) : 1;
    const nextReviewDate = new Date();
    nextReviewDate.setDate(nextReviewDate.getDate() + daysAhead);

    try {
      if (user && supabase) {
        const { error: updateError } = await supabase
          .from('words')
          .update({
            mastery: nextMastery,
            review_count: prevReviews + 1,
            next_review_at: nextReviewDate.toISOString(),
          })
          .eq('id', currentWord.id)
          .eq('user_id', user.id);

        if (updateError) throw updateError;
      }

      setWords((prev) =>
        prev.map((w) =>
          w.id === currentWord.id
            ? { ...w, mastery: nextMastery, review_count: prevReviews + 1 }
            : w
        )
      );
      setReviewedCount((c) => c + 1);
      setFlipped(false);

      if (index + 1 >= words.length) {
        setDone(true);
      } else {
        setIndex((i) => i + 1);
      }
    } catch (err) {
      setError(err?.message || 'Could not update this word.');
    } finally {
      setSaving(false);
    }
  }

  function handleRestart() {
    setIndex(0);
    setFlipped(false);
    setReviewedCount(0);
    setDone(false);
  }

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
    cursor: saving ? 'not-allowed' : 'pointer',
    opacity: saving ? 0.6 : 1,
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
    cursor: saving ? 'not-allowed' : 'pointer',
    opacity: saving ? 0.6 : 1,
  };

  if (loading) {
    return (
      <main style={pageStyle}>
        <p style={microLabelStyle}>FLASHCARDS</p>
        <h1 style={{ fontFamily: "'Instrument Serif', 'Lora', serif", fontSize: '34px', fontWeight: 400, margin: '0 0 18px' }}>
          Word Practice
        </h1>
        <div style={{ ...cardStyle, color: 'var(--text-secondary)', fontSize: '14px' }}>
          Loading your saved words...
        </div>
      </main>
    );
  }

  if (words.length === 0) {
    return (
      <main style={pageStyle}>
        <p style={microLabelStyle}>FLASHCARDS</p>
        <h1 style={{ fontFamily: "'Instrument Serif', 'Lora', serif", fontSize: '34px', fontWeight: 400, margin: '0 0 12px' }}>
          No words to practice yet
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '14px', lineHeight: 1.6, margin: '0 0 24px' }}>
          Save words from the whiteboard during your live calls, and they will appear here for quick flashcard practice.
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <button type="button" style={buttonPrimary} onClick={() => navigate('/live')}>
            Start Live Call
          </button>
          <button type="button" style={buttonSecondary} onClick={() => navigate('/progress')}>
            Back to Progress
          </button>
        </div>
      </main>
    );
  }

  if (done) {
    return (
      <main style={pageStyle}>
        <p style={microLabelStyle}>COMPLETE</p>
        <h1 style={{ fontFamily: "'Instrument Serif', 'Lora', serif", fontSize: '34px', fontWeight: 400, margin: '0 0 10px' }}>
          Nice work!
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '14px', lineHeight: 1.6, margin: '0 0 24px' }}>
          You reviewed {reviewedCount} saved {reviewedCount === 1 ? 'word' : 'words'} today.
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <button type="button" style={buttonPrimary} onClick={handleRestart}>
            Practice Again
          </button>
          <button type="button" style={buttonSecondary} onClick={() => navigate('/progress')}>
            Back to Progress
          </button>
        </div>
      </main>
    );
  }

  const isArabicScript = currentWord.language === 'sindhi' || currentWord.language === 'urdu';

  return (
    <main style={pageStyle}>
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '20px',
          gap: '12px',
        }}
      >
        <button
          type="button"
          onClick={() => navigate('/progress')}
          style={{
            minHeight: '44px',
            padding: '0 14px',
            borderRadius: '999px',
            border: '1px solid var(--border-subtle)',
            backgroundColor: 'transparent',
            color: 'var(--text-secondary)',
            fontSize: '13px',
            cursor: 'pointer',
          }}
        >
          ← Progress
        </button>
        <span
          style={{
            fontSize: '12px',
            color: 'var(--accent-primary)',
            border: '1px solid var(--border-luxury)',
            borderRadius: '999px',
            padding: '5px 12px',
            backgroundColor: 'var(--bg-surface)',
          }}
        >
          {index + 1} / {words.length}
        </span>
      </header>

      <p style={microLabelStyle}>FLASHCARD PRACTICE</p>

      {error && (
        <div style={{ ...cardStyle, borderColor: 'var(--error)', color: 'var(--error)', fontSize: '13px', marginBottom: '14px' }}>
          {error}
        </div>
      )}

      <div
        role="button"
        tabIndex={0}
        aria-label="Flip flashcard"
        onClick={() => setFlipped((f) => !f)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setFlipped((f) => !f);
          }
        }}
        style={{
          minHeight: '240px',
          borderRadius: '22px',
          border: '1px solid var(--border-luxury)',
          background: 'linear-gradient(155deg, var(--bg-elevated), var(--bg-surface))',
          padding: '28px 22px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          cursor: 'pointer',
          userSelect: 'none',
          marginBottom: '18px',
        }}
      >
        {!flipped ? (
          <>
            <div
              dir={isArabicScript ? 'rtl' : 'ltr'}
              style={{
                fontFamily: isArabicScript ? "'Noto Naskh Arabic', serif" : "'Inter', sans-serif",
                fontSize: isArabicScript ? '42px' : '32px',
                fontWeight: 700,
                lineHeight: isArabicScript ? 1.9 : 1.25,
                color: 'var(--accent-primary)',
              }}
            >
              {currentWord.word}
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '14px' }}>
              Tap card to reveal meaning
            </div>
          </>
        ) : (
          <>
            {currentWord.roman && (
              <div style={{ fontSize: '20px', fontWeight: 600, color: 'var(--accent-primary)', marginBottom: '6px' }}>
                {currentWord.roman}
              </div>
            )}
            <div style={{ fontSize: '17px', color: 'var(--text-primary)', lineHeight: 1.45 }}>
              {currentWord.meaning}
            </div>
            {currentWord.example_sentence && (
              <div
                style={{
                  fontSize: '13px',
                  color: 'var(--text-secondary)',
                  marginTop: '14px',
                  paddingTop: '12px',
                  borderTop: '1px solid var(--border-subtle)',
                  lineHeight: 1.55,
                  width: '100%',
                }}
              >
                {currentWord.example_sentence}
              </div>
            )}
          </>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
        <button type="button" style={buttonSecondary} disabled={saving} onClick={() => handleAnswer(false)}>
          Review Again
        </button>
        <button type="button" style={buttonPrimary} disabled={saving} onClick={() => handleAnswer(true)}>
          Got It
        </button>
      </div>
    </main>
  );
}
