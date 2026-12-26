import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { supabase } from '../lib/supabase.js';

const LEARN_OPTIONS = [
  { value: 'sindhi', label: 'Sindhi (Top Priority)' },
  { value: 'urdu', label: 'Urdu' },
  { value: 'english', label: 'English' },
];

const HELP_OPTIONS = [
  { value: 'english', label: 'English' },
  { value: 'roman_urdu', label: 'Roman Urdu' },
  { value: 'urdu', label: 'Urdu' },
];

const TONE_OPTIONS = [
  { id: 'dosti', label: 'Friendly' },
  { id: 'seedha', label: 'Direct' },
  { id: 'roast', label: 'Roast 16+' },
];

export default function SettingsPage() {
  const navigate = useNavigate();
  const { user, profile, refreshProfile, signOut } = useAuth();

  const [primaryLanguage, setPrimaryLanguage] = useState('sindhi');
  const [helpLanguage, setHelpLanguage] = useState('english');
  const [tutorTone, setTutorTone] = useState('dosti');
  const [autoBalance, setAutoBalance] = useState(true);
  const [memoryEnabled, setMemoryEnabled] = useState(true);

  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const ageGroup = profile?.age_group || '18+';
  const isUnder16 = ageGroup === '10-12' || ageGroup === '13-15';

  useEffect(() => {
    if (profile) {
      setPrimaryLanguage(profile.primary_language || 'sindhi');
      setHelpLanguage(profile.help_language || 'english');
      const tone = profile.tutor_tone || 'dosti';
      setTutorTone(isUnder16 && tone === 'roast' ? 'dosti' : tone);
      setAutoBalance(profile.auto_balance !== false);
      setMemoryEnabled(profile.memory_enabled !== false);
    }
  }, [profile, isUnder16]);

  async function handleSaveSettings() {
    if (!user || !supabase || saving) return;
    setSaving(true);
    setError('');
    setNotice('');

    const safeTone = isUnder16 && tutorTone === 'roast' ? 'dosti' : tutorTone;

    try {
      const { error: updateError } = await supabase
        .from('profiles')
        .update({
          primary_language: primaryLanguage,
          help_language: helpLanguage,
          tutor_tone: safeTone,
          auto_balance: autoBalance,
          memory_enabled: memoryEnabled,
          updated_at: new Date().toISOString(),
        })
        .eq('id', user.id);

      if (updateError) throw updateError;
      if (typeof refreshProfile === 'function') {
        await refreshProfile();
      }
      setNotice('Settings saved.');
    } catch (err) {
      setError(err?.message || 'Could not save settings.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDownloadData() {
    if (!user || !supabase || exporting) return;
    setExporting(true);
    setError('');
    setNotice('');

    try {
      const [profileRes, sessionsRes, wordsRes, memoriesRes, statsRes] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
        supabase.from('sessions').select('*').eq('user_id', user.id),
        supabase.from('words').select('*').eq('user_id', user.id),
        supabase.from('memories').select('*').eq('user_id', user.id),
        supabase.from('daily_stats').select('*').eq('user_id', user.id),
      ]);

      const payload = {
        exported_at: new Date().toISOString(),
        profile: profileRes.data || null,
        sessions: sessionsRes.data || [],
        words: wordsRes.data || [],
        memories: memoriesRes.data || [],
        daily_stats: statsRes.data || [],
      };

      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'bolu-ai-my-data.json';
      a.click();
      URL.revokeObjectURL(url);
      setNotice('Your data file has been downloaded.');
    } catch (err) {
      setError(err?.message || 'Could not export your data.');
    } finally {
      setExporting(false);
    }
  }

  async function handleDeleteLearningData() {
    if (!user || !supabase || deleting) return;
    setDeleting(true);
    setError('');
    setNotice('');

    try {
      await Promise.all([
        supabase.from('messages').delete().eq('user_id', user.id),
        supabase.from('words').delete().eq('user_id', user.id),
        supabase.from('memories').delete().eq('user_id', user.id),
        supabase.from('daily_stats').delete().eq('user_id', user.id),
      ]);
      const { error: sessError } = await supabase.from('sessions').delete().eq('user_id', user.id);
      if (sessError) throw sessError;

      setConfirmDeleteOpen(false);
      setNotice('All learning history, words, and memories have been deleted.');
    } catch (err) {
      setError(err?.message || 'Could not delete your learning data.');
    } finally {
      setDeleting(false);
    }
  }

  async function handleSignOut() {
    if (typeof signOut === 'function') {
      await signOut();
    } else if (supabase) {
      await supabase.auth.signOut();
    }
    navigate('/login');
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
    marginBottom: '16px',
  };

  const selectStyle = {
    width: '100%',
    minHeight: '46px',
    backgroundColor: 'var(--bg-elevated)',
    border: '1px solid var(--border-subtle)',
    borderRadius: '12px',
    color: 'var(--text-primary)',
    padding: '0 12px',
    fontSize: '14px',
    fontFamily: 'inherit',
    outline: 'none',
    boxSizing: 'border-box',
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
    opacity: saving ? 0.65 : 1,
  };

  const buttonSecondary = {
    width: '100%',
    minHeight: '46px',
    borderRadius: '999px',
    border: '1px solid var(--border-luxury)',
    backgroundColor: 'var(--bg-elevated)',
    color: 'var(--text-primary)',
    fontWeight: 500,
    fontSize: '14px',
    cursor: 'pointer',
  };

  return (
    <main style={pageStyle}>
      <header style={{ marginBottom: '20px' }}>
        <p style={microLabelStyle}>PREFERENCES</p>
        <h1
          style={{
            fontFamily: "'Instrument Serif', 'Lora', serif",
            fontSize: '34px',
            fontWeight: 400,
            lineHeight: 1.15,
            margin: '0 0 6px',
          }}
        >
          Settings
        </h1>
        <p style={{ margin: 0, fontSize: '14px', color: 'var(--text-secondary)' }}>
          Choose your languages, tutor tone, and privacy controls.
        </p>
      </header>

      {error && (
        <div style={{ ...cardStyle, borderColor: 'var(--error)', color: 'var(--error)', fontSize: '13px' }}>
          {error}
        </div>
      )}

      {notice && (
        <div style={{ ...cardStyle, borderColor: 'var(--success)', color: 'var(--success)', fontSize: '13px' }}>
          {notice}
        </div>
      )}

      <section style={cardStyle}>
        <label
          htmlFor="settings-learn-lang"
          style={{ display: 'block', fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '6px' }}
        >
          Language I want to learn
        </label>
        <select
          id="settings-learn-lang"
          style={selectStyle}
          value={primaryLanguage}
          onChange={(e) => setPrimaryLanguage(e.target.value)}
        >
          {LEARN_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <label
          htmlFor="settings-help-lang"
          style={{ display: 'block', fontSize: '12px', color: 'var(--text-secondary)', margin: '14px 0 6px' }}
        >
          Tutor help language
        </label>
        <select
          id="settings-help-lang"
          style={selectStyle}
          value={helpLanguage}
          onChange={(e) => setHelpLanguage(e.target.value)}
        >
          {HELP_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <div style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: '16px 0 8px' }}>
          Tutor tone
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {TONE_OPTIONS.map((tone) => {
            const locked = tone.id === 'roast' && isUnder16;
            const active = tutorTone === tone.id;
            return (
              <button
                key={tone.id}
                type="button"
                disabled={locked}
                onClick={() => setTutorTone(tone.id)}
                style={{
                  minHeight: '40px',
                  padding: '0 16px',
                  borderRadius: '999px',
                  border: active ? '1px solid var(--accent-primary)' : '1px solid var(--border-subtle)',
                  backgroundColor: active ? 'var(--accent-primary)' : 'var(--bg-elevated)',
                  color: active ? '#130E16' : 'var(--text-secondary)',
                  fontSize: '13px',
                  fontWeight: active ? 600 : 400,
                  cursor: locked ? 'not-allowed' : 'pointer',
                  opacity: locked ? 0.45 : 1,
                }}
              >
                {locked ? 'Roast (16+ locked)' : tone.label}
              </button>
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
            paddingBottom: '14px',
            borderBottom: '1px solid var(--border-subtle)',
          }}
        >
          <div>
            <div style={{ fontSize: '14px', fontWeight: 500 }}>Auto balance</div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
              Switch between Tutor and Roleplay automatically
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoBalance}
            onClick={() => setAutoBalance((v) => !v)}
            style={{
              width: '48px',
              height: '28px',
              borderRadius: '999px',
              border: '1px solid var(--border-subtle)',
              backgroundColor: autoBalance ? 'var(--accent-primary)' : 'var(--bg-elevated)',
              position: 'relative',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <span
              style={{
                position: 'absolute',
                top: '3px',
                left: autoBalance ? '23px' : '3px',
                width: '20px',
                height: '20px',
                borderRadius: '50%',
                backgroundColor: autoBalance ? '#130E16' : 'var(--text-primary)',
                transition: 'left 180ms ease-out',
              }}
            />
          </button>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            paddingTop: '14px',
          }}
        >
          <div>
            <div style={{ fontSize: '14px', fontWeight: 500 }}>Memory</div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
              Keep short summaries from past sessions
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={memoryEnabled}
            onClick={() => setMemoryEnabled((v) => !v)}
            style={{
              width: '48px',
              height: '28px',
              borderRadius: '999px',
              border: '1px solid var(--border-subtle)',
              backgroundColor: memoryEnabled ? 'var(--accent-primary)' : 'var(--bg-elevated)',
              position: 'relative',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <span
              style={{
                position: 'absolute',
                top: '3px',
                left: memoryEnabled ? '23px' : '3px',
                width: '20px',
                height: '20px',
                borderRadius: '50%',
                backgroundColor: memoryEnabled ? '#130E16' : 'var(--text-primary)',
                transition: 'left 180ms ease-out',
              }}
            />
          </button>
        </div>

        <div style={{ marginTop: '16px' }}>
          <button type="button" style={buttonPrimary} disabled={saving} onClick={handleSaveSettings}>
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </section>

      <section style={cardStyle}>
        <p style={{ ...microLabelStyle, marginBottom: '10px' }}>PRIVACY & DATA</p>
        <p style={{ margin: '0 0 12px', fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
          Audio is never stored — only text transcripts and short learning summaries.
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <button type="button" style={buttonSecondary} disabled={exporting} onClick={handleDownloadData}>
            {exporting ? 'Preparing download...' : 'Download My Data (JSON)'}
          </button>

          {!confirmDeleteOpen ? (
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              style={{
                ...buttonSecondary,
                borderColor: 'rgba(224, 122, 122, 0.45)',
                color: 'var(--error)',
                backgroundColor: 'transparent',
              }}
            >
              Delete My Learning Data
            </button>
          ) : (
            <div
              style={{
                border: '1px solid var(--error)',
                borderRadius: '14px',
                padding: '12px',
                backgroundColor: 'rgba(224, 122, 122, 0.08)',
              }}
            >
              <p style={{ margin: '0 0 10px', fontSize: '13px', color: 'var(--text-primary)', lineHeight: 1.45 }}>
                This will permanently remove your sessions, saved words, and memories. Continue?
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <button
                  type="button"
                  style={buttonSecondary}
                  disabled={deleting}
                  onClick={() => setConfirmDeleteOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDeleteLearningData}
                  style={{
                    ...buttonSecondary,
                    backgroundColor: 'var(--error)',
                    borderColor: 'var(--error)',
                    color: '#130E16',
                    fontWeight: 600,
                  }}
                >
                  {deleting ? 'Deleting...' : 'Yes, Delete'}
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      <button
        type="button"
        onClick={handleSignOut}
        style={{
          ...buttonSecondary,
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-secondary)',
          backgroundColor: 'transparent',
        }}
      >
        Sign Out
      </button>
    </main>
  );
}
