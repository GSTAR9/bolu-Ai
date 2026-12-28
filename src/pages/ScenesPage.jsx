import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { SCENES } from '../data/catalog.js';

const CATEGORIES = ['All', 'Daily Life', 'Career', 'Discussion', 'Tech'];

export default function ScenesPage() {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const [category, setCategory] = useState('All');

  const primaryLang = profile?.primary_language || 'sindhi';
  const filtered =
    category === 'All'
      ? SCENES
      : SCENES.filter((scene) => scene.category === category);

  function getStarter(scene) {
    if (primaryLang === 'sindhi') return scene.starterSindhi || '';
    if (primaryLang === 'urdu') return scene.starterUrdu || '';
    return scene.starterEnglish || '';
  }

  return (
    <main className="app-shell with-bottom-nav">
      <header style={{ marginBottom: 18 }}>
        <div className="micro-label">Library • Bolu AI</div>
        <h1 className="font-display" style={{ fontSize: 38, margin: '6px 0 6px' }}>
          All scenes
        </h1>
        <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 14 }}>
          Pick any scene and jump straight into live voice practice.
        </p>
      </header>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
        {CATEGORIES.map((cat) => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              style={{
                minHeight: 40,
                padding: '0 14px',
                borderRadius: 9999,
                fontSize: 13,
                fontWeight: active ? 600 : 500,
                background: active ? 'var(--accent-primary)' : 'var(--bg-surface)',
                color: active ? 'var(--accent-primary-ink)' : 'var(--text-secondary)',
                border: active
                  ? '1px solid var(--accent-primary)'
                  : '1px solid var(--border-subtle)',
              }}
            >
              {cat}
            </button>
          );
        })}
      </div>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {filtered.map((scene) => {
          const isRtl = primaryLang === 'sindhi' || primaryLang === 'urdu';
          const starter = getStarter(scene);
          return (
            <div key={scene.id} className="card-surface" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span className="micro-label">{scene.category}</span>
                <span className="micro-label" style={{ color: 'var(--accent-bronze)' }}>
                  {scene.minutes} min • {scene.level}
                </span>
              </div>
              <h2 className="font-display" style={{ fontSize: 26, margin: 0 }}>
                {scene.title}
              </h2>
              <p style={{ margin: 0, fontSize: 14, color: 'var(--text-secondary)' }}>
                {scene.subtitle}
              </p>
              {starter && (
                <p
                  dir={isRtl ? 'rtl' : 'ltr'}
                  className={isRtl ? 'rtl-script' : ''}
                  style={{
                    margin: '4px 0 6px',
                    fontSize: isRtl ? 20 : 15,
                    color: 'var(--accent-primary)',
                    textAlign: isRtl ? 'right' : 'left',
                  }}
                >
                  {starter}
                </p>
              )}
              <button
                type="button"
                className="btn-primary"
                onClick={() =>
                  navigate('/live', {
                    state: {
                      sceneId: scene.id,
                      sceneSlug: scene.slug || scene.id,
                      sceneTitle: scene.title,
                      language: primaryLang,
                      mode: 'roleplay',
                    },
                  })
                }
              >
                Start Scene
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
