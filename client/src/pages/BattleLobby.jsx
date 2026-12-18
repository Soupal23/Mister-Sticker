import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Swords, Bot, Users, Trophy, ArrowRight } from 'lucide-react';
import { api, createSocket } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export default function BattleLobby() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('themed');
  const [joinCode, setJoinCode] = useState('');
  const [leaderboard, setLeaderboard] = useState([]);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/battles/leaderboard')
      .then((res) => setLeaderboard(res.data.players || []))
      .catch(() => {});
  }, []);

  function handleCreateRoom(vsBot) {
    if (!user) return navigate('/auth');
    setError('');
    setCreating(true);

    const socket = createSocket();
    socket.on('connect', () => {
      socket.emit('create_room', { mode, vsBot }, (res) => {
        socket.disconnect();
        setCreating(false);
        if (res?.ok && res.roomCode) {
          navigate(`/battle/${res.roomCode}`);
        } else {
          setError(res?.error || 'Could not create room');
        }
      });
    });

    socket.on('connect_error', (err) => {
      socket.disconnect();
      setCreating(false);
      setError(err.message || 'Could not connect to battle server');
    });
  }

  function handleJoin(e) {
    e.preventDefault();
    if (!user) return navigate('/auth');
    const clean = joinCode.trim().toUpperCase();
    if (clean.length < 4) return;
    navigate(`/battle/${clean}`);
  }

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-zinc-800 bg-gradient-to-br from-zinc-900 via-zinc-900 to-fuchsia-950/30 p-6">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-300">
          <Swords className="h-3.5 w-3.5" />
          3 Rounds · AI Vision Judge
        </div>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Sticker Battle Arena
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-zinc-400">
          Each player drops 1 sticker per round across 3 rounds. After the final reveal, Gemini
          Vision inspects all 6 stickers, roasts both decks, and crowns the champion.
        </p>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-5 rounded-3xl border border-zinc-800 bg-zinc-900/70 p-6 lg:col-span-7">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Battle Mode
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMode('themed')}
                className={`rounded-2xl border p-3.5 text-left transition ${
                  mode === 'themed'
                    ? 'border-emerald-500/60 bg-emerald-500/10'
                    : 'border-zinc-800 bg-zinc-950 hover:border-zinc-700'
                }`}
              >
                <p className="text-sm font-bold text-white">Themed Scenarios</p>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Funny college &amp; life prompts each round
                </p>
              </button>
              <button
                type="button"
                onClick={() => setMode('freestyle')}
                className={`rounded-2xl border p-3.5 text-left transition ${
                  mode === 'freestyle'
                    ? 'border-fuchsia-500/60 bg-fuchsia-500/10'
                    : 'border-zinc-800 bg-zinc-950 hover:border-zinc-700'
                }`}
              >
                <p className="text-sm font-bold text-white">Freestyle Flex</p>
                <p className="mt-0.5 text-xs text-zinc-400">
                  No rules — drop your funniest stickers
                </p>
              </button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              disabled={creating}
              onClick={() => handleCreateRoom(false)}
              className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-500 py-3.5 text-sm font-bold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              <Users className="h-4 w-4" />
              Create 2-Player Room
            </button>

            <button
              type="button"
              disabled={creating}
              onClick={() => handleCreateRoom(true)}
              className="flex items-center justify-center gap-2 rounded-2xl border border-fuchsia-500/50 bg-fuchsia-500/15 py-3.5 text-sm font-bold text-fuchsia-200 transition hover:bg-fuchsia-500/25 disabled:opacity-50"
            >
              <Bot className="h-4 w-4" />
              Play Solo vs. Bot
            </button>
          </div>

          <form onSubmit={handleJoin} className="pt-2">
            <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Have a Room Code?
            </label>
            <div className="mt-2 flex gap-2">
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="e.g. MS4K9P"
                maxLength={6}
                className="flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-2.5 text-sm font-mono uppercase tracking-widest text-white placeholder-zinc-600 focus:border-emerald-500 focus:outline-none"
              />
              <button
                type="submit"
                className="flex items-center gap-1.5 rounded-xl bg-zinc-100 px-4 py-2.5 text-sm font-bold text-zinc-950 transition hover:bg-white"
              >
                Join
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </form>

          {error && <p className="text-sm text-rose-400">{error}</p>}
        </div>

        <div className="rounded-3xl border border-zinc-800 bg-zinc-900/70 p-6 lg:col-span-5">
          <div className="flex items-center gap-2 text-amber-400">
            <Trophy className="h-5 w-5" />
            <h2 className="text-base font-bold text-white">Exhibition Leaderboard</h2>
          </div>

          {leaderboard.length === 0 ? (
            <p className="mt-6 text-center text-sm text-zinc-500">
              No battles finished yet — start a match to claim #1!
            </p>
          ) : (
            <div className="mt-4 space-y-2">
              {leaderboard.map((p, idx) => (
                <div
                  key={p._id}
                  className="flex items-center justify-between rounded-xl border border-zinc-800/80 bg-zinc-950/70 px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-lg text-xs font-bold ${
                        idx === 0
                          ? 'bg-amber-400 text-zinc-950'
                          : idx === 1
                          ? 'bg-zinc-300 text-zinc-950'
                          : idx === 2
                          ? 'bg-amber-700 text-white'
                          : 'bg-zinc-800 text-zinc-400'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <span className="text-sm font-semibold text-white">{p.username}</span>
                  </div>
                  <div className="text-right text-xs">
                    <span className="font-bold text-emerald-400">{p.battleWins}W</span>
                    <span className="ml-2 text-zinc-500">{p.xp} XP</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
