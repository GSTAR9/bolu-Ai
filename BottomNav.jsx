import { NavLink } from 'react-router-dom';
import { HomeIcon, ProgressIcon, ProfileIcon, SettingsIcon } from './Icons.jsx';

const NAV_ITEMS = [
  { to: '/home', label: 'Home', Icon: HomeIcon },
  { to: '/progress', label: 'Progress', Icon: ProgressIcon },
  { to: '/profile', label: 'Profile', Icon: ProfileIcon },
  { to: '/settings', label: 'Settings', Icon: SettingsIcon },
];

export default function BottomNav() {
  return (
    <nav className="bottom-nav glass-panel" aria-label="Primary navigation">
      {NAV_ITEMS.map(({ to, label, Icon }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
        >
          <Icon size={20} />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
