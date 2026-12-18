import { useState } from 'react';
import { Routes, Route, NavLink, Link } from 'react-router-dom';
import { Sparkles, Swords, Compass, FolderHeart, Sticker, LogOut, Phone, LogIn } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import Auth from './pages/Auth';
import Explore from './pages/Explore';
import CreateStudio from './pages/CreateStudio';
import BattleLobby from './pages/BattleLobby';
import BattleArena from './pages/BattleArena';
import MyPacks from './pages/MyPacks';
import LinkWhatsAppModal from './components/LinkWhatsAppModal';

function AppShell() {
  const { user, logout } = useAuth();
  const [waModalOpen, setWaModalOpen] = useState(false);

  const navItems = [
    { to: '/', label: 'Explore', icon: Compass },
    { to: '/create', label: 'AI Studio', icon: Sparkles },
    { to: '/battle', label: 'Battle', icon: Swords },
    { to: '/packs', label: 'My Packs', icon: FolderHeart },
  ];

  return (
    <div className="min-h-screen bg-[#0E0F14] text-zinc-100">
      <header className="sticky top-0 z-40 border-b border-[#222532] bg-[#0E0F14]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5">
          <NavLink to="/" className="flex items-center gap-2.5 text-base font-bold tracking-tight text-white">
            <span className="glow-mint flex h-9 w-9 items-center justify-center rounded-xl bg-[#2BF27A] text-[#08130C]">
              <Sticker className="h-5 w-5" strokeWidth={2.4} />
            </span>
            <span className="font-display hidden text-sm font-bold tracking-tight text-white sm:inline">
              Mister Sticker
            </span>
          </NavLink>

          <nav className="flex items-center gap-1 rounded-full border border-[#262936] bg-[#14161E] p-1">
            {navItems.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all duration-200 ${
                    isActive
                      ? 'glow-mint bg-[#2BF27A] text-[#08130C]'
                      : 'text-zinc-400 hover:text-white'
                  }`
                }
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="hidden md:inline">{label}</span>
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => setWaModalOpen(true)}
                  className={`flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                    user.whatsappNumber
                      ? 'border-[#2BF27A]/40 bg-[#2BF27A]/10 text-[#2BF27A]'
                      : 'border-[#262936] bg-[#161820] text-zinc-200 hover:border-[#2BF27A]/50'
                  }`}
                >
                  <Phone className="h-3.5 w-3.5 text-[#2BF27A]" />
                  <span className="hidden sm:inline">
                    {user.whatsappNumber ? `+${user.whatsappNumber}` : 'Link WhatsApp'}
                  </span>
                </button>
                <span className="hidden rounded-full border border-[#262936] bg-[#161820] px-3 py-1.5 text-xs font-semibold text-zinc-300 lg:inline">
                  {user.username}
                </span>
                <button
                  type="button"
                  onClick={logout}
                  title="Log out"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#262936] bg-[#161820] text-zinc-400 transition hover:border-rose-500/50 hover:text-rose-400"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/auth"
                  className="hidden items-center gap-1.5 rounded-full border border-[#262936] bg-[#161820] px-3.5 py-1.5 text-xs font-semibold text-zinc-200 transition hover:border-[#2BF27A]/50 sm:flex"
                >
                  <Phone className="h-3.5 w-3.5 text-[#2BF27A]" />
                  Link WhatsApp
                </Link>
                <Link
                  to="/auth"
                  className="glow-mint flex items-center gap-1.5 rounded-full bg-[#2BF27A] px-4 py-1.5 text-xs font-bold text-[#08130C] transition hover:brightness-110"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Log In
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-7">
        <Routes>
          <Route path="/auth" element={<Auth />} />
          <Route path="/" element={<Explore />} />
          <Route path="/create" element={<CreateStudio />} />
          <Route path="/battle" element={<BattleLobby />} />
          <Route path="/battle/:code" element={<BattleArena />} />
          <Route path="/packs" element={<MyPacks />} />
        </Routes>
      </main>

      <LinkWhatsAppModal isOpen={waModalOpen} onClose={() => setWaModalOpen(false)} />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}
