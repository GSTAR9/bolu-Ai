import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { supabase } from '../lib/supabase.js';

const INTEREST_OPTIONS = [
  'Technology',
  'Music',
  'Travel',
  'Books',
  'Cooking',
  'Gaming',
  'Movies',
  'History',
  'Art',
  'Science',
];

export default function ProfilePage() {
  const { user, profile, refreshProfile } = useAuth();

  const [displayName, setDisplayName] = useState('');
  const [interests, setInterests] = useState([]);
  const [customInstructions, setCustomInstructions] = useState('');
  const [memories, setMemories] = useState([]);
  const [loadingMemories, setLoadingMemories] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.display_name || '');
      setInterests(Array.isArray(profile.interests) ? profile.interests : []);
      setCustomInstructions(profile.custom_instructions || '');
    }
  }, [profile]);

  useEffect(() => {
    let cancelled = false;

    async function loadMemories() {
      if (!user || !supabase) {
        setLoadingMemories(false);
        return;
      }
      setLoadingMemories(true);
      try {
        const { data, error: memError } = await supabase
          .from('memories')
          .select('id, content, category, created_at')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(30);

        if (memError) throw memError;
        if (!cancelled) setMemories(data || []);
      } catch (err) {
        if (!cancelled) {
          setError(err?.message || 'Could not load saved memories.');
        }
      } finally {
        if (!cancelled) setLoadingMemories(false);
      }
    }

    loadMemories();
    return () => {
      cancelled = true;
    };
  }, [user]);

  function toggleInterest(item) {
    setInterests((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    if (!user || !supabase || saving) return;

    setSaving(true);
    setError('');
    setNotice('');

    try {
      const { error: updateError } = await supabase
        .from('profiles')
        .update({
          display_name: displayName.trim() || 'Learner',
          interests,
          custom_instructions: customInstructions.trim(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', user.id);

      if (updateError) throw updateError;
      if (typeof refreshProfile === 'function') {
        await refreshProfile();
      }
      setNotice('Profile saved.');
    } catch (err) {
      setError(err?.message || 'Could not save your profile.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteMemory(memoryId) {
    if (!user || !supabase) return;
    setError('');
    try {
      const { error: delError } = await supabase
        .from('memories')
        .delete()
        .eq('id', memoryId)
        .eq('user_id', user.id);

      if (delError) throw delError;
      setMemories((prev) => prev.filter((m) => m.id !== memoryId));
    } catch (err) {
      setError(err?.message || 'Could not delete memory.');
    }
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

  const inputStyle = {
    width: '100%',
    backgroundColor: 'var(--bg-elevated)',
    border: '1px solid var(--border-subtle)',
    borderRadius: '12px',
    color: 'var(--text-primary)',
    padding: '12px',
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

  return (
    <main style={pageStyle}>
      <header style={{ marginBottom: '20px' }}>
        <p style={microLabelStyle}>ABOUT ME</p>
        <h1
          style={{
            fontFamily: "'Instrument Serif', 'Lora', serif",
            fontSize: '34px',
            fontWeight: 400,
            lineHeight: 1.15,
            margin: '0 0 6px',
          }}
        >
          Profile
        </h1>
        <p style={{ margin: 0, fontSize: '14px', color: 'var(--text-secondary)' }}>
          Personalize what Bolu talks about and how it teaches you.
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

      <form onSubmit={handleSaveProfile}>
        <section style={cardStyle}>
          <label
            htmlFor="profile-display-name"
            style={{ display: 'block', fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '6px' }}
          >
            Display name
          </label>
          <input
            id="profile-display-name"
            type="text"
            style={inputStyle}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Your name"
          />

          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: '16px 0 8px' }}>
            Your interests
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {INTEREST_OPTIONS.map((item) => {
              const active = interests.includes(item);
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => toggleInterest(item)}
                  style={{
                    minHeight: '38px',
                    padding: '0 14px',
                    borderRadius: '999px',
                    border: active ? '1px solid var(--accent-primary)' : '1px solid var(--border-subtle)',
                    backgroundColor: active ? 'var(--accent-primary)' : 'var(--bg-elevated)',
                    color: active ? '#130E16' : 'var(--text-secondary)',
                    fontSize: '13px',
                    fontWeight: active ? 600 : 400,
                    cursor: 'pointer',
                  }}
                >
                  {item}
                </button>
              );
            })}
          </div>
        </section>

        <section style={cardStyle}>
          <p style={{ ...microLabelStyle, marginBottom: '6px' }}>CUSTOM INSTRUCTIONS</p>
          <label
            htmlFor="profile-instructions"
            style={{ display: 'block', fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '10px', lineHeight: 1.5 }}
          >
            Tell Bolu how to guide you during live calls.
          </label>
          <textarea
            id="profile-instructions"
            rows={4}
            style={{ ...inputStyle, resize: 'vertical' }}
            value={customInstructions}
            onChange={(e) => setCustomInstructions(e.target.value)}
            placeholder="Example: Speak slowly and explain new words with short examples."
          />
          <div style={{ marginTop: '14px' }}>
            <button type="submit" style={buttonPrimary} disabled={saving}>
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </section>
      </form>

      <section style={cardStyle}>
        <p style={{ ...microLabelStyle, marginBottom: '8px' }}>WHAT BOLU REMEMBERS</p>
        {loadingMemories ? (
          <p style={{ margin: 0, fontSize: '14px', color: 'var(--text-secondary)' }}>Loading memories...</p>
        ) : memories.length === 0 ? (
          <p style={{ margin: 0, fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
            No memories saved yet. Short summaries from future calls will appear here so you stay in control.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {memories.map((mem) => (
              <div
                key={mem.id}
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '14px',
                  padding: '12px 14px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: '12px',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <p style={{ margin: 0, fontSize: '13.5px', lineHeight: 1.5, color: 'var(--text-primary)' }}>
                    {mem.content}
                  </p>
                  {mem.category && (
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'inline-block', marginTop: '4px' }}>
                      {mem.category}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteMemory(mem.id)}
                  style={{
                    flexShrink: 0,
                    minHeight: '36px',
                    padding: '0 12px',
                    borderRadius: '999px',
                    border: '1px solid rgba(224, 122, 122, 0.4)',
                    backgroundColor: 'transparent',
                    color: 'var(--error)',
                    fontSize: '12px',
                    cursor: 'pointer',
                  }}
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
