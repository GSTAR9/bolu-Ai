import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { supabase } from '../lib/supabase.js';

const AGE_GROUPS = [
  { value: '10-12', label: '10–12 saal' },
  { value: '13-15', label: '13–15 saal' },
  { value: '16-17', label: '16–17 saal' },
  { value: '18+', label: '18+ saal' },
];

export default function LoginPage() {
  const navigate = useNavigate();
  const { signIn, signUp, isSupabaseConfigured } = useAuth();

  const [mode, setMode] = useState('login'); // 'login' | 'signup'
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [ageGroup, setAgeGroup] = useState('18+');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setMessage('');

    if (!isSupabaseConfigured) {
      setError('Supabase keys abhi set nahi hain. Demo ke liye neeche Preview button dabao.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'login') {
        const { error: err } = await signIn({ email, password });
        if (err) throw err;
        navigate('/home');
      } else {
        const { data, error: err } = await signUp({
          email,
          password,
          displayName: displayName.trim(),
        });
        if (err) throw err;

        const isMinor = ageGroup !== '18+';
        const safeTone = ageGroup === '10-12' || ageGroup === '13-15' ? 'dosti' : 'dosti';

        // Save initial age group and safety flags if session is immediately active
        if (data?.user && data?.session) {
          await supabase
            .from('profiles')
            .update({
              display_name: displayName.trim(),
              age_group: ageGroup,
              is_minor: isMinor,
              tutor_tone: safeTone,
            })
            .eq('id', data.user.id);

          navigate(isMinor ? '/consent' : '/onboarding');
        } else {
          setMessage('Account ban gaya! Email check karke confirm karo, phir login karo.');
          setMode('login');
        }
      }
    } catch (err) {
      setError(err?.message || 'Kuch ghalat ho gaya. Dobara try karo.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="app-shell">
      <header style={{ textAlign: 'center', margin: '18px 0 24px' }}>
        <img
          src="/icons/bolu-icon-192.png"
          alt="Bolu AI"
          width="68"
          height="68"
          style={{ borderRadius: 18, border: '1px solid var(--border-luxury)', marginBottom: 14 }}
        />
        <div className="micro-label">Bolu AI • Access</div>
        <h1 className="font-display" style={{ fontSize: 36, margin: '6px 0 6px' }}>
          {mode === 'login' ? 'Khush aamdeed' : 'Naya account'}
        </h1>
        <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 14 }}>
          Sindhi, Urdu aur English bolne ki daily practice — bilkul free.
        </p>
      </header>

      <div className="card-luxury" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 6,
            padding: 4,
            borderRadius: 9999,
            background: 'var(--bg-base)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <button
            type="button"
            onClick={() => { setMode('login'); setError(''); setMessage(''); }}
            style={{
              minHeight: 44,
              borderRadius: 9999,
              border: 'none',
              fontWeight: 600,
              fontSize: 14,
              background: mode === 'login' ? 'var(--accent-primary)' : 'transparent',
              color: mode === 'login' ? 'var(--accent-primary-ink)' : 'var(--text-secondary)',
            }}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => { setMode('signup'); setError(''); setMessage(''); }}
            style={{
              minHeight: 44,
              borderRadius: 9999,
              border: 'none',
              fontWeight: 600,
              fontSize: 14,
              background: mode === 'signup' ? 'var(--accent-primary)' : 'transparent',
              color: mode === 'signup' ? 'var(--accent-primary-ink)' : 'var(--text-secondary)',
            }}
          >
            Sign Up
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {mode === 'signup' && (
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span className="micro-label">Naam</span>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Apna naam likhein"
                style={inputStyle}
              />
            </label>
          )}

          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span className="micro-label">Email</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              style={inputStyle}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span className="micro-label">Password</span>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Kam az kam 6 characters"
              style={inputStyle}
            />
          </label>

          {mode === 'signup' && (
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span className="micro-label">Umar (Age Check • 10+)</span>
              <select
                value={ageGroup}
                onChange={(e) => setAgeGroup(e.target.value)}
                style={inputStyle}
              >
                {AGE_GROUPS.map((g) => (
                  <option key={g.value} value={g.value}>
                    {g.label}
                  </option>
                ))}
              </select>
              {ageGroup !== '18+' && (
                <span style={{ fontSize: 12, color: 'var(--accent-primary)' }}>
                  18 se kam umar ke students ke liye agle step par parent consent zaroori hoga.
                </span>
              )}
            </label>
          )}

          {error && (
            <div style={{ fontSize: 13, color: 'var(--error)', padding: '8px 12px', borderRadius: 12, border: '1px solid rgba(224,122,122,0.3)' }}>
              {error}
            </div>
          )}

          {message && (
            <div style={{ fontSize: 13, color: 'var(--success)', padding: '8px 12px', borderRadius: 12, border: '1px solid rgba(127,200,169,0.3)' }}>
              {message}
            </div>
          )}

          <button type="submit" className="btn-primary" disabled={busy} style={{ marginTop: 4 }}>
            {busy ? 'Please wait...' : mode === 'login' ? 'Login karein' : 'Account banayein'}
          </button>
        </form>
      </div>

      <div style={{ marginTop: 14 }}>
        <button type="button" className="btn-secondary" onClick={() => navigate('/onboarding')}>
          Preview bina login ke
        </button>
      </div>
    </main>
  );
}

const inputStyle = {
  width: '100%',
  minHeight: 46,
  padding: '10px 14px',
  borderRadius: 14,
  border: '1px solid var(--border-subtle)',
  backgroundColor: 'var(--bg-base)',
  color: 'var(--text-primary)',
  fontSize: 15,
  outline: 'none',
};
