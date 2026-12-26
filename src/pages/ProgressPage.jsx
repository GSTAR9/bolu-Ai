import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { supabase } from '../lib/supabase.js';

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function toDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function computeStreak(statsRows) {
  const activeDates = new Set(
    statsRows
      .filter((row) => (Number(row.speaking_seconds) || 0) > 0 || (Number(row.sessions_used) || 0) > 0)
      .map((row) => row.stat_date)
  );
  if (activeDates.size === 0) return 0;

  let streak = 0;
  const cursor = new Date();
  if (!activeDates.has(toDateKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (activeDates.has(toDateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function masteryBadge(value) {
  const score = Number(value) || 0;
  if (score >= 80) return { text: 'Mastered', color: 'var(--success)' };
  if (score >= 40) return { text: 'Learning', color: 'var(--accent-primary)' };
  return { text: 'New', color: 'var(--text-secondary)' };
}

export default function ProgressPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [stats, setStats] = useState([]);
  const [words, setWords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function loadProgress() {
      if (!user || !supabase) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError('');
      try {
        const sinceDate = new Date();
        sinceDate.setDate(sinceDate.getDate() - 30);
        const sinceKey = toDateKey(sinceDate);

        const [statsRes, wordsRes] = await Promise.all([
          supabase
            .from('daily_stats')
            .select('stat_date, sessions_used, user_turns_used, speaking_seconds, words_learned')
            .eq('user_id', user.id)
            .gte('stat_date', sinceKey)
            .order('stat_date', { ascending: false }),
          supabase
            .from('words')
            .select('id, language, word, roman, meaning, mastery, review_count, created_at')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false })
            .limit(30),
        ]);

        if (statsRes.error) throw statsRes.error;
        if (wordsRes.error) throw wordsRes.error;

        if (!cancelled) {
          setStats(statsRes.data || []);
          setWords(wordsRes.data || []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err?.message || 'Could not load your progress.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadProgress();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const summary = useMemo(() => {
    const todayKey = toDateKey(new Date());
    const statsByDate = new Map(stats.map((row) => [row.stat_date, row]));
    const todayRow = statsByDate.get(todayKey);

    const totalMinutes = Math.round(
      stats.reduce((sum, row) => sum + (Number(row.speaking_seconds) || 0), 0) / 60
    );
    const totalWords = words.length;
    const streak = computeStreak(stats);
    const todaySessions = Number(todayRow?.sessions_used) || 0;

    const last7Days = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = toDateKey(d);
      const row = statsByDate.get(key);
      const minutes = Math.round(((Number(row?.speaking_seconds) || 0) / 60) * 10) / 10;
      last7Days.push({
        key,
        label: DAY_LABELS[d.getDay()],
        minutes,
        isToday: i === 0,
      });
    }

    const maxMinutes = Math.max(5, ...last7Days.map((item) => item.minutes));
    return { streak, totalMinutes, totalWords, todaySessions, last7Days, maxMinutes };
  }, [stats, words]);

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

  const primaryButton = {
    minHeight: '44px',
    padding: '0 18px',
    borderRadius: '999px',
    border: 'none',
    backgroundColor: 'var(--accent-primary)',
    color: '#130E16',
    fontWeight: 600,
    fontSize: '14px',
    cursor: 'pointer',
  };

  if (loading) {
    return (
      <main style={pageStyle}>
        <p style={microLabelStyle}>PROGRESS</p>
        <h1 style={{ fontFamily: "'Instrument Serif', 'Lora', serif", fontSize: '34px', fontWeight: 400, margin: '0 0 18px' }}>
          Your Growth
        </h1>
        <div style={{ ...cardStyle, color: 'var(--text-secondary)', fontSize: '14px' }}>
          Loading your progress and saved words...
        </div>
      </main>
    );
  }

  return (
    <main style={pageStyle}>
      <header style={{ marginBottom: '20px' }}>
        <p style={microLabelStyle}>PROGRESS</p>
        <h1
          style={{
            fontFamily: "'Instrument Serif', 'Lora', serif",
            fontSize: '34px',
            fontWeight: 400,
            lineHeight: 1.15,
            margin: '0 0 6px',
          }}
        >
          Your Growth
        </h1>
        <p style={{ margin: 0, fontSize: '14px', color: 'var(--text-secondary)' }}>
          Short daily speaking builds real confidence.
        </p>
      </header>

      {error && (
        <div style={{ ...cardStyle, borderColor: 'var(--error)', marginBottom: '16px', color: 'var(--error)', fontSize: '14px' }}>
          {error}
        </div>
      )}

      <section
        aria-label="Progress highlights"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: '10px',
          marginBottom: '16px',
        }}
      >
        <div style={{ ...cardStyle, padding: '14px 10px', textAlign: 'center' }}>
          <div style={{ fontSize: '26px', fontWeight: 600, color: 'var(--accent-primary)', lineHeight: 1.1 }}>
            {summary.streak}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '6px' }}>Day Streak</div>
        </div>

        <div style={{ ...cardStyle, padding: '14px 10px', textAlign: 'center' }}>
          <div style={{ fontSize: '26px', fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.1 }}>
            {summary.totalMinutes}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '6px' }}>Mins Spoken</div>
        </div>

        <div style={{ ...cardStyle, padding: '14px 10px', textAlign: 'center' }}>
          <div style={{ fontSize: '26px', fontWeight: 600, color: 'var(--success)', lineHeight: 1.1 }}>
            {summary.totalWords}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '6px' }}>Saved Words</div>
        </div>
      </section>

      <section style={{ ...cardStyle, marginBottom: '16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '14px' }}>
          <div>
            <p style={{ ...microLabelStyle, marginBottom: '2px' }}>LAST 7 DAYS</p>
            <div style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>
              Today: {summary.todaySessions} / 2 sessions
            </div>
          </div>
          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Minutes</span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
            gap: '8px',
            alignItems: 'end',
            height: '112px',
          }}
        >
          {summary.last7Days.map((day) => {
            const pct = day.minutes > 0 ? Math.max(14, Math.round((day.minutes / summary.maxMinutes) * 100)) : 8;
            const barColor = day.isToday
              ? 'var(--accent-primary)'
              : day.minutes > 0
                ? 'var(--accent-bronze)'
                : 'var(--bg-elevated)';
            return (
              <div
                key={day.key}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  height: '100%',
                  gap: '6px',
                }}
              >
                <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                  {day.minutes > 0 ? Math.round(day.minutes) : ''}
                </div>
                <div
                  style={{
                    width: '100%',
                    maxWidth: '28px',
                    height: `${pct}%`,
                    borderRadius: '8px 8px 4px 4px',
                    backgroundColor: barColor,
                    border: day.minutes > 0 ? 'none' : '1px solid var(--border-subtle)',
                    transition: 'height 280ms ease-out',
                  }}
                />
                <div
                  style={{
                    fontSize: '11px',
                    color: day.isToday ? 'var(--accent-primary)' : 'var(--text-muted)',
                    fontWeight: day.isToday ? 600 : 400,
                  }}
                >
                  {day.label}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section style={cardStyle}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            marginBottom: '14px',
          }}
        >
          <div>
            <p style={{ ...microLabelStyle, marginBottom: '2px' }}>WORD HISTORY</p>
            <div style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>
              {words.length} saved words
            </div>
          </div>
          <button type="button" style={primaryButton} onClick={() => navigate('/flashcards')}>
            Practice
          </button>
        </div>

        {words.length === 0 ? (
          <p style={{ margin: 0, fontSize: '14px', lineHeight: 1.6, color: 'var(--text-secondary)' }}>
            No saved words yet. Tap Save on the whiteboard during a live call to build your list.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {words.map((item) => {
              const badge = masteryBadge(item.mastery);
              const isArabicScript = item.language === 'sindhi' || item.language === 'urdu';
              return (
                <div
                  key={item.id}
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: '14px',
                    padding: '12px 14px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '12px',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div
                      dir={isArabicScript ? 'rtl' : 'ltr'}
                      style={{
                        fontFamily: isArabicScript ? "'Noto Naskh Arabic', serif" : "'Inter', sans-serif",
                        fontSize: isArabicScript ? '20px' : '16px',
                        lineHeight: isArabicScript ? 1.9 : 1.35,
                        color: 'var(--text-primary)',
                        textAlign: isArabicScript ? 'right' : 'left',
                      }}
                    >
                      {item.word}
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                      {item.roman ? `${item.roman} · ` : ''}
                      {item.meaning}
                    </div>
                  </div>
                  <span
                    style={{
                      flexShrink: 0,
                      fontSize: '11px',
                      color: badge.color,
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '999px',
                      padding: '4px 10px',
                      backgroundColor: 'var(--bg-surface)',
                    }}
                  >
                    {badge.text}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
