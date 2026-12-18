import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sticker, Zap, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Auth() {
  const { login, register, loginAsGuest } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register(username, email, password);
      }
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.error || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  }

  async function handleGuest() {
    setError('');
    setLoading(true);
    try {
      await loginAsGuest(username || undefined);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.error || 'Could not start guest session');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-8">
      <div className="glow-mint mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#2BF27A] text-[#08130C]">
        <Sticker className="h-7 w-7" strokeWidth={2.4} />
      </div>
      <h1 className="font-display text-center text-2xl font-extrabold text-white">
        Welcome to Mister Sticker
      </h1>
      <p className="mt-2 text-center text-sm text-zinc-400">
        Save trending stickers straight to WhatsApp, generate custom ones with AI, and battle
        friends.
      </p>

      <div className="glow-mint-soft mt-6 w-full rounded-3xl border border-[#262936] bg-[#161820] p-6">
        <div className="grid grid-cols-2 rounded-full border border-[#262936] bg-[#11131A] p-1">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`rounded-full py-2 text-xs font-bold transition ${
              mode === 'login' ? 'bg-[#2BF27A] text-[#08130C]' : 'text-zinc-400 hover:text-white'
            }`}
          >
            Log In
          </button>
          <button
            type="button"
            onClick={() => setMode('register')}
            className={`rounded-full py-2 text-xs font-bold transition ${
              mode === 'register' ? 'bg-[#2BF27A] text-[#08130C]' : 'text-zinc-400 hover:text-white'
            }`}
          >
            Sign Up
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Username
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="meme_lord_99"
                required
                className="mt-1.5 w-full rounded-full border border-[#262936] bg-[#11131A] px-4 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-[#2BF27A] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@college.edu"
              required
              className="mt-1.5 w-full rounded-full border border-[#262936] bg-[#11131A] px-4 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-[#2BF27A] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              minLength={6}
              className="mt-1.5 w-full rounded-full border border-[#262936] bg-[#11131A] px-4 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-[#2BF27A] focus:outline-none"
            />
          </div>

          {error && <p className="text-sm text-rose-400">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="glow-mint flex w-full items-center justify-center gap-2 rounded-full bg-[#2BF27A] py-3 text-xs font-extrabold text-[#08130C] transition hover:brightness-110 disabled:opacity-50"
          >
            {loading ? 'Please wait...' : mode === 'login' ? 'Log In' : 'Create Account'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-[#262936]" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
            or exhibition demo
          </span>
          <div className="h-px flex-1 bg-[#262936]" />
        </div>

        <button
          type="button"
          onClick={handleGuest}
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-full border border-[#FACC15]/45 bg-[#FACC15]/10 py-3 text-xs font-extrabold text-[#FACC15] transition hover:bg-[#FACC15]/20 disabled:opacity-50"
        >
          <Zap className="h-4 w-4 fill-current" />
          Continue as Guest
        </button>
      </div>
    </div>
  );
}
