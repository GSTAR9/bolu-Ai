import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { MicIcon } from '../components/Icons.jsx';
import { SCENES } from '../data/catalog.js';

const MODES = [
  {
    id: 'auto',
    label: 'Auto',
    note: 'Auto mode: aap ki pichli baaton se Bolu khud tay karta hai ke aaj lesson ho ya roleplay.',
  },
  {
    id: 'tutor',
    label: 'Tutor',
    note: 'Tutor mode: Bolu whiteboard ke saath naye lafz, sahi talaffuz aur chhoti practice karwata hai.',
  },
  {
    id: 'roleplay',
    label: 'Roleplay',
    note: 'Roleplay mode: asli Pakistani scenes mein natural bolne ki live practice.',
  },
];

const LANG_LABEL = {
  sindhi: 'Sindhi',
  urdu: 'Urdu',
  english: 'English',
};

export default function HomePage() {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const [mode, setMode] = useState('auto');

  const displayName = profile?.display_name?.trim() || 'Dost';
  const primaryLang = profile?.primary_language || 'sindhi';
  const activeMode = MODES.find((m) => m.id === mode) || MODES[0];

  const featuredScene = SCENES[0];
  const quickScenes = SCENES.slice(1, 4);

  function startScene(scene) {
    navigate('/live', {
      state: {
        sceneId: scene.id,
        sceneTitle: scene.title,
        language: primaryLang,
        mode,
      },
    });
  }

  return (
    <main className="app-shell with-bottom-nav">
      <header style={{ marginBottom: 20 }}>
        <div className="micro-label">
          Salam {displayName} • {LANG_LABEL[primaryLang]}
        </div>
        <h1 className="font-display" style={{ fontSize: 40, margin: '6px 0 0' }}>
          Aaj ka scene
        </h1>
      </header>

      {/* Featured Scene Card */}
      <section
        className="card-luxury"
        style={{
          marginBottom: 18,
          background:
            'radial-gradient(circle at 85% 15%, rgba(166,124,82,0.22) 0%, rgba(29,22,34,0.96) 62%)',
        }}
      >
        <div className="micro-label" style={{ color: 'var(--accent-primary)' }}>
          Bolu ne aap ke liye chuna
        </div>
        <h2 className="font-display" style={{ fontSize: 30, margin: '8px 0 6px' }}>
          {featuredScene.title}
        </h2>
        <div style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 18 }}>
          {featuredScene.minutes} min • {LANG_LABEL[primaryLang]} • {featuredScene.level}
        </div>
        <button type="button" className="btn-primary" onClick={() => startScene(featuredScene)}>
          <MicIcon size={18} />
          <span>Baat shuru karein</span>
        </button>
      </section>

      {/* Mode Switcher: Auto | Tutor | Roleplay */}
      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: 6,
          padding: 5,
          borderRadius: 9999,
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          marginBottom: 14,
        }}
        role="group"
        aria-label="Practice mode"
      >
        {MODES.map((item) => {
          const active = mode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setMode(item.id)}
              style={{
                minHeight: 44,
                borderRadius: 9999,
                border: 'none',
                fontSize: 14,
                fontWeight: active ? 600 : 500,
                background: active ? 'var(--accent-primary)' : 'transparent',
                color: active ? 'var(--accent-primary-ink)' : 'var(--text-secondary)',
              }}
            >
              {item.label}
            </button>
          );
        })}
      </section>

      {/* Subtle Bronze Editorial Note */}
      <p
        style={{
          margin: '0 0 20px',
          paddingLeft: 12,
          borderLeft: '2px solid var(--accent-bronze)',
          fontSize: 14,
          color: 'var(--text-secondary)',
          lineHeight: 1.55,
        }}
      >
        {activeMode.note}
      </p>

      {/* Quick Scene Cards */}
      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: 10,
          marginBottom: 16,
        }}
      >
        {quickScenes.map((scene) => (
          <button
            key={scene.id}
            type="button"
            onClick={() => startScene(scene)}
            style={{
              minHeight: 74,
              padding: '12px 8px',
              borderRadius: 18,
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              fontSize: 13,
              fontWeight: 500,
              color: 'var(--text-primary)',
              lineHeight: 1.3,
              textAlign: 'center',
            }}
          >
            {scene.title}
          </button>
        ))}
      </section>

      {/* Links to Full Scenes Library & Tutor Picker */}
      <section style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <Link to="/scenes" className="btn-secondary" style={{ fontSize: 14 }}>
          All Scenes
        </Link>
        <Link to="/tutors" className="btn-secondary" style={{ fontSize: 14 }}>
          Tutor Picker
        </Link>
      </section>
    </main>
  );
}
