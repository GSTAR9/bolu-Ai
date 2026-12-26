import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import BottomNav from './components/BottomNav.jsx';
import LoginPage from './pages/LoginPage.jsx';
import ConsentPage from './pages/ConsentPage.jsx';
import OnboardingPage from './pages/OnboardingPage.jsx';
import HomePage from './pages/HomePage.jsx';
import ScenesPage from './pages/ScenesPage.jsx';
import TutorsPage from './pages/TutorsPage.jsx';
import LiveTalkPage from './pages/LiveTalkPage.jsx';
import ReviewPage from './pages/ReviewPage.jsx';
import ProgressPage from './pages/ProgressPage.jsx';
import FlashcardsPage from './pages/FlashcardsPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import { OfflinePage } from './pages/ScreenStubs.jsx';

} from './pages/ScreenStubs.jsx';


// Routes where the frosted bottom navigation bar is visible
const BOTTOM_NAV_PATHS = new Set([
  '/home',
  '/progress',
  '/profile',
  '/settings',
  '/review',
  '/scenes',
  '/tutors',
  '/flashcards',
]);

export default function App() {
  const { pathname } = useLocation();
  const showBottomNav = BOTTOM_NAV_PATHS.has(pathname);

  return (
    <>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/consent" element={<ConsentPage />} />
        <Route path="/onboarding" element={<OnboardingPage />} />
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
