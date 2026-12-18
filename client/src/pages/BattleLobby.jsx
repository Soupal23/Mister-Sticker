import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Swords, Bot, Users, Trophy, ArrowRight, CheckCircle2, Zap } from 'lucide-react';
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
      <section className="glow-magenta-soft rounded-3xl border border-[#E11D64]/45 bg-gradient-to-br from-[#161822] via-[#151720] to-[#23121C] p-6 sm:p-8">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FACC15] px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#0E0F14]">
          <Swords className="h-3.5 w-3.5" />
          3 Rounds · AI Vision Judge
        </div>
        <h1 className="font-display mt-4 text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
          Sticker Battle Arena
        </h1>
        <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-zinc-400">
          Each player drops 1 sticker per round across 3 rounds. After the final reveal,{' '}
          <span className="font-bold text-[#FACC15]">Gemini Vision</span> inspects all 6 stickers,
          roasts both decks, and crowns the champion.
        </p>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-5 rounded-3xl border border-[#262936] bg-[#161820] p-6 lg:col-span-7">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              Battle Mode
            </p>
            <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setMode('themed')}
                className={`relative rounded-2xl border p-4 text-left transition ${
                  mode === 'themed'
                    ? 'border-[#2BF27A]/60 bg-[#122019]'
                    : 'border-[#262936] bg-[#11131A] hover:border-zinc-600'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p
                    className={`text-sm font-extrabold ${
                      mode === 'themed' ? 'text-[#2BF27A]' : 'text-white'
                    }`}
                  >
                    Themed Scenarios
                  </p>
                  <CheckCircle2
                    className={`h-4 w-4 ${
                      mode === 'themed' ? 'text-[#2BF27A]' : 'text-zinc-600'
                    }`}
                  />
                </div>
                <p className="mt-1 text-xs text-zinc-400">
                  Funny college &amp; life prompts each round
                </p>
              </button>

              <button
                type="button"
                onClick={() => setMode('freestyle')}
                className={`relative rounded-2xl border p-4 text-left transition ${
                  mode === 'freestyle'
                    ? 'border-[#E11D64]/65 bg-[#23121B]'
                    : 'border-[#262936] bg-[#11131A] hover:border-zinc-600'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p
                    className={`text-sm font-extrabold ${
                      mode === 'freestyle' ? 'text-[#FF4D8D]' : 'text-white'
                    }`}
                  >
                    Freestyle Flex
                  </p>
                  <Zap
                    className={`h-4 w-4 ${
                      mode === 'freestyle' ? 'text-[#FF4D8D]' : 'text-zinc-500'
                    }`}
                  />
                </div>
                <p className="mt-1 text-xs text-zinc-400">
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
              className="glow-mint flex items-center justify-center gap-2 rounded-full bg-[#2BF27A] py-3.5 text-xs font-extrabold text-[#08130C] transition hover:brightness-110 disabled:opacity-50"
            >
              <Users className="h-4 w-4" />
              Create 2-Player Room
            </button>

            <button
              type="button"
              disabled={creating}
              onClick={() => handleCreateRoom(true)}
              className="glow-magenta flex items-center justify-center gap-2 rounded-full bg-[#E11D64] py-3.5 text-xs font-extrabold text-white transition hover:brightness-110 disabled:opacity-50"
            >
              <Bot className="h-4 w-4" />
              Play Solo vs. Bot
            </button>
          </div>

          <div className="h-px bg-[#222532]" />

          <form onSubmit={handleJoin}>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              Have a Room Code?
            </label>
            <div className="mt-2.5 flex gap-2.5">
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="E.G. MS4K9P"
                maxLength={6}
                className="flex-1 rounded-full border border-[#262936] bg-[#11131A] px-5 py-2.5 font-mono text-sm uppercase tracking-widest text-white placeholder-zinc-500 focus:border-[#2BF27A] focus:outline-none"
              />
              <button
                type="submit"
                className="flex items-center gap-1.5 rounded-full bg-white px-6 py-2.5 text-xs font-extrabold text-[#0E0F14] transition hover:bg-zinc-200"
              >
                Join
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </form>

          {error && <p className="text-sm text-rose-400">{error}</p>}
        </div>

        <div className="flex flex-col justify-between rounded-3xl border border-[#262936] bg-[#161820] p-6 lg:col-span-5">
          <div>
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FACC15] text-[#0E0F14]">
                <Trophy className="h-4 w-4" />
              </span>
              <h2 className="font-display text-base font-bold text-white">
                Exhibition Leaderboard
              </h2>
            </div>

            {leaderboard.length === 0 ? (
              <div className="mt-8 rounded-2xl border border-dashed border-[#262936] bg-[#11131A] px-4 py-10 text-center">
                <p className="text-sm font-semibold text-zinc-300">No battles finished yet</p>
                <p className="mt-1 text-xs text-zinc-500">
                  Start a 3-round match to claim #1 on the board!
                </p>
              </div>
            ) : (
              <div className="mt-5 space-y-2.5">
                {leaderboard.map((p, idx) => {
                  const isFirst = idx === 0;
                  const xpColor =
                    idx === 0
                      ? 'text-[#FACC15]'
                      : idx === 1
                      ? 'text-[#2BF27A]'
                      : idx === 2
                      ? 'text-[#FF4D8D]'
                      : 'text-zinc-300';

                  return (
                    <div
                      key={p._id}
                      className={`flex items-center justify-between rounded-2xl border px-4 py-3 transition ${
                        isFirst
                          ? 'glow-acid-soft border-[#FACC15]/60 bg-[#1B1914]'
                          : 'border-[#262936] bg-[#11131A]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-extrabold ${
                            idx === 0
                              ? 'bg-[#FACC15] text-[#0E0F14]'
                              : idx === 1
                              ? 'bg-[#262936] text-white'
                              : idx === 2
                              ? 'bg-[#262936] text-zinc-300'
                              : 'bg-[#1D202B] text-zinc-400'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <div>
                          <p className="text-sm font-bold text-white">{p.username}</p>
                          <p className="text-[11px] text-zinc-500">
                            {p.battleWins} {p.battleWins === 1 ? 'Win' : 'Wins'}
                          </p>
                        </div>
                      </div>
                      <span className={`font-mono text-xs font-extrabold ${xpColor}`}>
                        {(p.xp || 0).toLocaleString()} XP
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <p className="mt-6 text-center text-[11px] text-zinc-500">
            Start a 3-round match to claim your spot on the board.
          </p>
        </div>
      </div>
    </div>
  );
}
