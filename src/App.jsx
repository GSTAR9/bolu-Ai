import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import BottomNav from './components/BottomNav.jsx';
import {
  HomePage,
  LiveTalkPage,
  OnboardingPage,
  LoginPage,
  ConsentPage,
  ReviewPage,
  ProgressPage,
  ProfilePage,
  SettingsPage,
  ScenesPage,
  TutorsPage,
  FlashcardsPage,
  OfflinePage,
} from './pages/ScreenStubs.jsx';

// Routes where the bottom navigation bar is visible
const BOTTOM_NAV_PATHS = new Set(['/home', '/progress', '/profile', '/settings', '/review', '/scenes', '/tutors', '/flashcards']);

export default function App() {
  const { pathname } = useLocation();
  const showBottomNav = BOTTOM_NAV_PATHS.has(pathname);

  return (
    <>
      <Routes>
        <Route path="/" element={<Navigate to="/home" replace />} />
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/consent" element={<ConsentPage />} />
        <Route path="/home" element={<HomePage />} />
        <Route path="/live" element={<LiveTalkPage />} />
        <Route path="/review" element={<ReviewPage />} />
        <Route path="/progress" element={<ProgressPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/scenes" element={<ScenesPage />} />
        <Route path="/tutors" element={<TutorsPage />} />
        <Route path="/flashcards" element={<FlashcardsPage />} />
        <Route path="/offline" element={<OfflinePage />} />
        <Route path="*" element={<Navigate to="/home" replace />} />
      </Routes>
      {showBottomNav && <BottomNav />}
    </>
  );
}
