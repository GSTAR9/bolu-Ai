import { Link } from 'react-router-dom';
import { MicIcon } from '../components/Icons.jsx';

// Reusable Step-1 skeleton wrapper so every route already respects theme tokens.
function RouteShell({ label, title, subtitle, children, withBottomNav = true }) {
  return (
    <main className={`app-shell${withBottomNav ? ' with-bottom-nav' : ''}`}>
      <header style={{ marginBottom: 20 }}>
        <div className="micro-label">{label}</div>
        <h1 className="font-display" style={{ fontSize: 38, margin: '6px 0 6px' }}>
          {title}
        </h1>
        {subtitle && (
          <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 15 }}>
            {subtitle}
          </p>
        )}
      </header>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14, flex: 1 }}>
        {children}
      </div>
    </main>
  );
}

export function HomePage() {
  return (
    <RouteShell
      label="Bolu AI • Step 1 Shell"
      title="Aaj ka scene"
      subtitle="Midnight Plum & Champagne Sand theme is locked and ready."
    >
      <div className="card-luxury">
        <div className="micro-label" style={{ color: 'var(--accent-primary)' }}>
          Auto mode ready
        </div>
        <h2 className="font-display" style={{ fontSize: 28, margin: '8px 0 6px' }}>
          Sukkur ke bazaar mein
        </h2>
        <p className="rtl-script" style={{ margin: '6px 0 14px', fontSize: 22, color: 'var(--text-primary)' }}>
          توهان جو نالو ڇا آهي؟
        </p>
        <Link to="/live" className="btn-primary">
          <MicIcon size={18} />
          <span>Start Live Talk</span>
        </Link>
      </div>

      <div className="card-surface" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="micro-label">Step 1 Route Preview</div>
        <Link to="/onboarding" className="btn-secondary">1. Shuru (Onboarding)</Link>
        <Link to="/login" className="btn-secondary">Login &amp; Age Check</Link>
        <Link to="/scenes" className="btn-secondary">All Scenes Library</Link>
        <Link to="/tutors" className="btn-secondary">Tutor Picker</Link>
        <Link to="/review" className="btn-secondary">4. Jaiza (Session Review)</Link>
        <Link to="/flashcards" className="btn-secondary">Flashcards Practice</Link>
      </div>
    </RouteShell>
  );
}

export function LiveTalkPage() {
  return (
    <RouteShell
      label="Live • Sindhi • Full-Screen"
      title="Bolu Live"
      subtitle="Full-screen mode (no bottom nav) for focused speaking practice."
      withBottomNav={false}
    >
      <div style={{ margin: '18px 0 8px' }}>
        <div className="voice-orb-wrap">
          <div className="voice-orb-ring" />
          <div className="voice-orb" />
        </div>
      </div>

      <div className="card-surface" style={{ textAlign: 'center' }}>
        <p className="rtl-script" style={{ margin: 0, fontSize: 26, textAlign: 'center' }}>
          چانهه پيئندا؟
        </p>
        <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
          Roman Urdu help appears only when needed.
        </p>
      </div>

      <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <Link to="/review" className="btn-primary">
          <MicIcon size={18} />
          <span>End Session &amp; View Jaiza</span>
        </Link>
        <Link to="/home" className="btn-secondary">Back to Home</Link>
      </div>
    </RouteShell>
  );
}

export function OnboardingPage() {
  return (
    <RouteShell label="1. Shuru" title="Zuban chunein" subtitle="Built in Step 3 with full onboarding art." withBottomNav={false}>
      <div className="card-surface">Priority: 1) Sindhi, 2) Urdu, 3) English.</div>
      <Link to="/home" className="btn-primary">Continue to Home</Link>
    </RouteShell>
  );
}

export function LoginPage() {
  return (
    <RouteShell label="Auth" title="Login" subtitle="Email + Password and 10+ Age Check coming in Step 2." withBottomNav={false}>
      <div className="card-surface">Supabase Auth connects here in Step 2.</div>
      <Link to="/consent" className="btn-secondary">Preview Parental Consent</Link>
      <Link to="/home" className="btn-primary">Back to Home</Link>
    </RouteShell>
  );
}

export function ConsentPage() {
  return (
    <RouteShell label="Safety • Under 18" title="Parental consent" subtitle="Required for younger students (10–17)." withBottomNav={false}>
      <div className="card-surface">Parent/guardian email + consent checkbox will live here.</div>
      <Link to="/home" className="btn-primary">Back to Home</Link>
    </RouteShell>
  );
}

export function ReviewPage() {
  return (
    <RouteShell label="4. Jaiza" title="Aaj ka jaiza" subtitle="Post-session diagnosis & memory summary (Step 7).">
      <div className="card-surface">Strengths, weak points, and tomorrow's Auto plan will render here.</div>
      <Link to="/home" className="btn-primary">Done</Link>
    </RouteShell>
  );
}

export function ProgressPage() {
  return (
    <RouteShell label="Taraqqi" title="Meri taraqqi" subtitle="Streak, weekly bars, and word history (Step 7).">
      <div className="card-surface">Weekly speaking bars &amp; saved words list.</div>
      <Link to="/flashcards" className="btn-primary">Practice Flashcards</Link>
    </RouteShell>
  );
}

export function ProfilePage() {
  return (
    <RouteShell label="Profile" title="Mere bare mein" subtitle="Interests, custom instructions, and memory list (Step 8).">
      <div className="card-surface">Users can view and delete everything Bolu remembers.</div>
    </RouteShell>
  );
}

export function SettingsPage() {
  return (
    <RouteShell label="Settings" title="Settings" subtitle="Language, tone (Dosti wala / Seedha / Roast 16+), data export/delete (Step 8).">
      <div className="card-surface">Memory toggle and privacy controls will live here.</div>
    </RouteShell>
  );
}

export function ScenesPage() {
  return (
    <RouteShell label="Library" title="All scenes" subtitle="Chai dhaba, bazaar, interview, and custom scenes (Step 4).">
      <div className="card-surface">Scene cards grid coming in Step 4.</div>
      <Link to="/home" className="btn-secondary">Back to Home</Link>
    </RouteShell>
  );
}

export function TutorsPage() {
  return (
    <RouteShell label="Tutors" title="Tutor chunein" subtitle="Sindhi, Urdu, and gamer tutor portraits (Step 4).">
      <div className="card-surface">Portrait cards plug in here in Step 4.</div>
      <Link to="/home" className="btn-secondary">Back to Home</Link>
    </RouteShell>
  );
}

export function FlashcardsPage() {
  return (
    <RouteShell label="Practice" title="Flashcards" subtitle="Saved word history practice deck (Step 7).">
      <div className="card-surface">Spaced review cards coming in Step 7.</div>
      <Link to="/progress" className="btn-secondary">Back to Progress</Link>
    </RouteShell>
  );
}

export function OfflinePage() {
  return (
    <RouteShell label="Offline" title="Internet nahi hai" subtitle="App shell loads offline; live AI needs internet." withBottomNav={false}>
      <div className="card-surface">Saved vocabulary review will remain available offline.</div>
      <Link to="/home" className="btn-primary">Retry</Link>
    </RouteShell>
  );
}
