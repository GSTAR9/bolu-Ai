import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { supabase } from '../lib/supabase.js';

// Priority order: 1) Sindhi, 2) Urdu, 3) English
const LANGUAGES = [
  { id: 'sindhi', native: 'سنڌي', label: 'Sindhi', isRtl: true },
  { id: 'urdu', native: 'اردو', label: 'Urdu', isRtl: true },
  { id: 'english', native: 'English', label: 'Angrezi', isRtl: false },
];

// User picks their own interests (never assume cricket)
const INTEREST_OPTIONS = [
  'Games',
  'Tech',
  'Cricket',
  'Movies',
  'Khana',
  'Business',
  'Safar',
];

export default function OnboardingPage() {
  const navigate = useNavigate();
  const { user, isSupabaseConfigured, loadProfile } = useAuth();

  const [selectedLang, setSelectedLang] = useState('sindhi');
  const [interests, setInterests] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function toggleInterest(item) {
    setInterests((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  }

  async function handleContinue() {
    setError('');

    const ordered = [
      selectedLang,
      ...LANGUAGES.map((l) => l.id).filter((id) => id !== selectedLang),
    ];

    if (!isSupabaseConfigured || !user) {
      navigate('/home');
      return;
    }

    setBusy(true);
    try {
      const { error: err } = await supabase
        .from('profiles')
        .update({
          primary_language: selectedLang,
          language_order: ordered,
          interests,
          onboarding_completed: true,
        })
        .eq('id', user.id);

      if (err) throw err;
      await loadProfile(user.id);
      navigate('/home');
    } catch (err) {
      setError(err?.message || 'Preferences save nahi ho sakin. Dobara try karein.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="app-shell">
      <header style={{ margin: '10px 0 22px' }}>
        <div className="micro-label">Bolu AI • Shuruat</div>
        <h1 className="font-display" style={{ fontSize: 36, margin: '6px 0 8px' }}>
          Aap kaun si zubaan seekhna chahte hain?
        </h1>
        <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 15 }}>
          Bolu usi zubaan mein baat karega, aur zaroorat par Roman Urdu mein madad dega.
        </p>
      </header>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 20 }}>
        {LANGUAGES.map((lang, idx) => {
          const active = selectedLang === lang.id;
          return (
            <button
              key={lang.id}
              type="button"
              onClick={() => setSelectedLang(lang.id)}
              style={{
                width: '100%',
                minHeight: 76,
                padding: '14px 18px',
                borderRadius: 20,
                background: active ? 'var(--bg-elevated)' : 'var(--bg-surface)',
                border: active
                  ? '1px solid var(--border-strong)'
                  : '1px solid var(--border-subtle)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                textAlign: 'left',
              }}
            >
              <div>
                <div
                  className={lang.isRtl ? 'rtl-script' : ''}
                  style={{
                    fontSize: lang.isRtl ? 26 : 22,
                    fontWeight: 500,
                    textAlign: 'left',
                    lineHeight: lang.isRtl ? 1.5 : 1.2,
                    color: 'var(--text-primary)',
                  }}
                >
                  {lang.native}
                </div>
                <div className="micro-label" style={{ marginTop: 2 }}>
                  {lang.label}
                </div>
              </div>

              <span
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 9999,
                  border: active
                    ? '1px solid var(--accent-primary)'
                    : '1px solid var(--border-subtle)',
                  background: active ? 'var(--accent-primary)' : 'transparent',
                  color: active ? 'var(--accent-primary-ink)' : 'var(--text-muted)',
                  display: 'grid',
                  placeItems: 'center',
                  fontSize: 13,
                  fontWeight: 600,
                  flexShrink: 0,
                }}
              >
                {idx + 1}
              </span>
            </button>
          );
        })}
      </section>

      <section className="card-surface" style={{ marginBottom: 20 }}>
        <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>
          Aap ki dilchaspiyan
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {INTEREST_OPTIONS.map((item) => {
            const active = interests.includes(item);
            return (
              <button
                key={item}
                type="button"
                onClick={() => toggleInterest(item)}
                style={{
                  minHeight: 44,
                  padding: '0 16px',
                  borderRadius: 9999,
                  fontSize: 14,
                  fontWeight: 500,
                  background: active ? 'rgba(230, 213, 184, 0.14)' : 'var(--bg-base)',
                  border: active
                    ? '1px solid var(--border-strong)'
                    : '1px solid var(--border-subtle)',
                  color: active ? 'var(--accent-primary)' : 'var(--text-secondary)',
                }}
              >
                {item}
              </button>
            );
          })}
        </div>
      </section>

      {error && (
        <div style={{ fontSize: 13, color: 'var(--error)', marginBottom: 12 }}>
          {error}
        </div>
      )}

      <div style={{ marginTop: 'auto' }}>
        <button type="button" className="btn-primary" onClick={handleContinue} disabled={busy}>
          {busy ? 'Saving...' : 'Aage barhein'}
        </button>
      </div>
    </main>
  );
}
