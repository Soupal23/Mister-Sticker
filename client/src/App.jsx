import { Routes, Route, NavLink } from 'react-router-dom';
import { Sparkles, Swords, Compass, FolderHeart, Sticker } from 'lucide-react';

function PlaceholderPage({ title, subtitle }) {
  return (
    <div className="mx-auto max-w-4xl py-16 text-center">
      <h1 className="text-3xl font-bold tracking-tight text-white">{title}</h1>
      <p className="mt-3 text-zinc-400">{subtitle}</p>
    </div>
  );
}

export default function App() {
  const navItems = [
    { to: '/', label: 'Explore', icon: Compass },
    { to: '/create', label: 'AI Studio', icon: Sparkles },
    { to: '/battle', label: 'Sticker Battle', icon: Swords },
    { to: '/packs', label: 'My Packs', icon: FolderHeart },
  ];

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="sticky top-0 z-40 border-b border-zinc-800/80 bg-zinc-950/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <NavLink to="/" className="flex items-center gap-2 text-lg font-bold tracking-tight text-white">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500 text-zinc-950">
              <Sticker className="h-5 w-5" />
            </span>
            Mister Sticker
          </NavLink>

          <nav className="flex items-center gap-1 sm:gap-2">
            {navItems.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                    isActive
                      ? 'bg-emerald-500/15 text-emerald-400'
                      : 'text-zinc-400 hover:bg-zinc-900 hover:text-white'
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                <span className="hidden sm:inline">{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        <Routes>
          <Route
            path="/"
            element={
              <PlaceholderPage
                title="Trending WhatsApp Stickers"
                subtitle="Telegram packs, viral Reddit cutouts, and community AI stickers — sent straight to your WhatsApp."
              />
            }
          />
          <Route
            path="/create"
            element={
              <PlaceholderPage
                title="AI Sticker Studio"
                subtitle="Describe any sticker idea and turn it into a 512x512 WhatsApp-ready WebP in seconds."
              />
            }
          />
          <Route
            path="/battle"
            element={
              <PlaceholderPage
                title="3-Round Sticker Battle Arena"
                subtitle="Challenge a friend or the Bot across 3 rounds and let Gemini Vision decide the winner."
              />
            }
          />
          <Route
            path="/packs"
            element={
              <PlaceholderPage
                title="My Saved Packs"
                subtitle="Manage your saved stickers and linked WhatsApp number."
              />
            }
          />
        </Routes>
      </main>
    </div>
  );
}
