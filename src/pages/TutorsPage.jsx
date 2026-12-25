import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { supabase } from '../lib/supabase.js';
import { TUTORS } from '../data/catalog.js';

export default function TutorsPage() {
  const navigate = useNavigate();
  const { user, profile, isSupabaseConfigured, loadProfile } = useAuth();
  const [savingId, setSavingId] = useState('');
  const [imgErrors, setImgErrors] = useState({});

  const isYoungMinor =
    profile?.age_group === '10-12' || profile?.age_group === '13-15';

  async function selectTutor(tutor) {
    if (tutor.tone === 'roast' && isYoungMinor) return;

    if (isSupabaseConfigured && user) {
      setSavingId(tutor.id);
      await supabase
        .from('profiles')
        .update({
          primary_language: tutor.language,
          tutor_tone: tutor.tone,
        })
        .eq('id', user.id);
      await loadProfile(user.id);
      setSavingId('');
    }

    navigate('/home');
  }

  return (
    <main className="app-shell with-bottom-nav">
      <header style={{ marginBottom: 18 }}>
        <div className="micro-label">Tutors • Bolu AI</div>
        <h1 className="font-display" style={{ fontSize: 38, margin: '6px 0 6px' }}>
          Tutor chunein
        </h1>
        <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 14 }}>
          Apni pasand ka lehja aur zaban select karein.
        </p>
      </header>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {TUTORS.map((tutor) => {
          const locked = tutor.tone === 'roast' && isYoungMinor;
          const active = profile?.tutor_tone === tutor.tone;
          const showFallback = Boolean(imgErrors[tutor.id]);

          return (
            <div
              key={tutor.id}
              className={active ? 'card-luxury' : 'card-surface'}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
                opacity: locked ? 0.6 : 1,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                {showFallback ? (
                  <div
                    style={{
                      width: 64,
                      height: 64,
                      borderRadius: 18,
                      border: '1px solid var(--border-luxury)',
                      background:
                        'radial-gradient(circle at 35% 30%, #fff8e8 0%, var(--accent-primary) 55%, var(--accent-bronze) 100%)',
                      color: 'var(--accent-primary-ink)',
                      display: 'grid',
                      placeItems: 'center',
                      fontFamily: 'var(--font-display)',
                      fontSize: 24,
                      fontWeight: 600,
                      flexShrink: 0,
                    }}
                  >
                    {tutor.initials}
                  </div>
                ) : (
                  <img
                    src={tutor.image}
                    alt={tutor.name}
                    width="64"
                    height="64"
                    onError={() =>
                      setImgErrors((prev) => ({ ...prev, [tutor.id]: true }))
                    }
                    style={{
                      width: 64,
                      height: 64,
                      borderRadius: 18,
                      objectFit: 'cover',
                      border: '1px solid var(--border-luxury)',
                      flexShrink: 0,
                    }}
                  />
                )}

                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="micro-label" style={{ color: 'var(--accent-bronze)' }}>
                    {tutor.role}
                  </div>
                  <h2 className="font-display" style={{ fontSize: 26, margin: '2px 0 4px' }}>
                    {tutor.name}
                  </h2>
                  <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>
                    {tutor.description}
                  </p>
                </div>
              </div>

              <button
                type="button"
                className={active ? 'btn-primary' : 'btn-secondary'}
                disabled={locked || savingId === tutor.id}
                onClick={() => selectTutor(tutor)}
              >
                {locked
                  ? '16+ ke liye (Safety lock)'
                  : savingId === tutor.id
                    ? 'Saving...'
                    : active
                      ? 'Selected ✓'
                      : 'Choose Tutor'}
              </button>
            </div>
          );
        })}
      </section>

      <div style={{ marginTop: 16 }}>
        <Link to="/home" className="btn-secondary">
          Back to Home
        </Link>
      </div>
    </main>
  );
}
