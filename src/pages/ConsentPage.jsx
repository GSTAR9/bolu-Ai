import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { supabase } from '../lib/supabase.js';

export default function ConsentPage() {
  const navigate = useNavigate();
  const { user, isSupabaseConfigured } = useAuth();

  const [parentEmail, setParentEmail] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!agreed) {
      setError('Aage barhne ke liye parent/guardian ki ijazat wala checkbox tick karein.');
      return;
    }

    if (!isSupabaseConfigured || !user) {
      navigate('/onboarding');
      return;
    }

    setBusy(true);
    try {
      const { error: err } = await supabase
        .from('profiles')
        .update({
          parent_email: parentEmail.trim(),
          parental_consent: true,
          is_minor: true,
        })
        .eq('id', user.id);

      if (err) throw err;
      navigate('/onboarding');
    } catch (err) {
      setError(err?.message || 'Consent save nahi ho saka. Dobara try karein.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="app-shell">
      <header style={{ margin: '12px 0 20px' }}>
        <div className="micro-label">Safety • Under 18</div>
        <h1 className="font-display" style={{ fontSize: 36, margin: '6px 0 6px' }}>
          Parent ki ijazat
        </h1>
        <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 15 }}>
          18 saal se kam umar ke students ke liye ye chhota safety step zaroori hai.
        </p>
      </header>

      <div className="card-luxury" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div
          style={{
            borderLeft: '2px solid var(--accent-bronze)',
            paddingLeft: 12,
            color: 'var(--text-secondary)',
            fontSize: 14,
            lineHeight: 1.6,
          }}
        >
          Bolu AI bilkul free hai, koi ads nahi hain, aur aap ki awaaz (audio) store nahi hoti —
          sirf text practice save hota hai, jisay aap kabhi bhi delete kar sakte hain.
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span className="micro-label">Parent / Guardian Email</span>
            <input
              type="email"
              required
              value={parentEmail}
              onChange={(e) => setParentEmail(e.target.value)}
              placeholder="parent@example.com"
              style={{
                width: '100%',
                minHeight: 46,
                padding: '10px 14px',
                borderRadius: 14,
                border: '1px solid var(--border-subtle)',
                backgroundColor: 'var(--bg-base)',
                color: 'var(--text-primary)',
                fontSize: 15,
                outline: 'none',
              }}
            />
          </label>

          <label
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 10,
              fontSize: 14,
              color: 'var(--text-primary)',
              cursor: 'pointer',
              minHeight: 44,
            }}
          >
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              style={{ width: 20, height: 20, marginTop: 2, accentColor: '#E6D5B8' }}
            />
            <span>
              Main tasdeeq karta/karti hoon ke mere walidain/guardian ne mujhe Bolu AI par zaban seekhne ki ijazat di hai.
            </span>
          </label>

          {error && (
            <div style={{ fontSize: 13, color: 'var(--error)' }}>
              {error}
            </div>
          )}

          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? 'Saving...' : 'Confirm & Aage barhein'}
          </button>
        </form>
      </div>
    </main>
  );
}
