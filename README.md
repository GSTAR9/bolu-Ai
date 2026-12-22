# Bolu AI — Step 1 (Project Setup + Locked Theme + Routing)

Voice-first AI language tutor PWA for Sindhi, Urdu, and English.

## Run Locally
```bash
npm install
npm run dev
```

## Included in Step 1
- `index.html` with locked fonts (`Instrument Serif`, `Inter`, `IBM Plex Mono`, `Noto Naskh Arabic`) and PWA manifest link
- `public/manifest.webmanifest` and `public/sw.js` (minimal offline shell)
- `src/styles/theme.css` (locked **Midnight Plum & Champagne Sand** design tokens, RTL rules, `prefers-reduced-motion`, 44px+ tap targets)
- `src/components/BottomNav.jsx` (frosted velvet-glass 4-tab nav: Home, Progress, Profile, Settings)
- `src/components/Icons.jsx` (clean inline SVG icons, no emoji mic)
- `src/App.jsx` & `src/pages/ScreenStubs.jsx` (all routes skeleton, `Live Talk` full-screen)

## Next Step
- **Step 2:** Supabase Auth + Postgres schema (`profiles`, `sessions`, `messages`, `words`, `memories`, `daily_stats`) with RLS.
