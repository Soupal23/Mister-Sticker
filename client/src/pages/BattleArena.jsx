import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Clock, CheckCircle2, Copy, Sparkles, Lock } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { motion } from 'framer-motion';
import { api, createSocket, resolveStickerUrl } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import JudgeVerdictModal from '../components/JudgeVerdictModal';

export default function BattleArena() {
  const { code } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const socketRef = useRef(null);
  const [roomState, setRoomState] = useState(null);
  const [error, setError] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(25);
  const [deckTab, setDeckTab] = useState('trending');
  const [trendingStickers, setTrendingStickers] = useState([]);
  const [savedStickers, setSavedStickers] = useState([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!user) {
      navigate('/auth');
      return;
    }

    api
      .get('/stickers/trending', { params: { limit: 36 } })
      .then((res) => setTrendingStickers(res.data.stickers || []))
      .catch(() => {});

    api
      .get('/packs')
      .then((res) => {
        const all = (res.data.packs || []).flatMap((p) => p.stickerIds || []);
        setSavedStickers(all);
        if (all.length >= 3) setDeckTab('saved');
      })
      .catch(() => {});

    const socket = createSocket();
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('join_room', { roomCode: code }, (res) => {
        if (res?.ok) {
          setRoomState(res.state);
        } else {
          setError(res?.error || 'Could not join battle room');
        }
      });
    });

    socket.on('room_state', (state) => setRoomState(state));
    socket.on('round_reveal', ({ state }) => setRoomState(state));
    socket.on('battle_verdict', ({ state }) => setRoomState(state));
    socket.on('connect_error', (err) => setError(err.message || 'Connection error'));

    return () => {
      socket.disconnect();
    };
  }, [code, user, navigate]);

  useEffect(() => {
    if (!roomState?.roundEndsAt) return;
    const interval = setInterval(() => {
      const diff = Math.max(0, Math.ceil((roomState.roundEndsAt - Date.now()) / 1000));
      setSecondsLeft(diff);
    }, 250);
    return () => clearInterval(interval);
  }, [roomState?.roundEndsAt]);

  function handlePickSticker(stickerId) {
    if (!socketRef.current || roomState?.status !== 'active') return;
    socketRef.current.emit('submit_sticker', { roomCode: code, stickerId }, (res) => {
      if (!res?.ok && res?.error) {
        setError(res.error);
      }
    });
  }

  function handleCopyLink() {
    navigator.clipboard.writeText(window.location.href).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (error && !roomState) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-rose-500/40 bg-zinc-900 p-8 text-center">
        <p className="text-base font-semibold text-rose-300">{error}</p>
        <button
          type="button"
          onClick={() => navigate('/battle')}
          className="mt-4 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-zinc-950"
        >
          Back to Lobby
        </button>
      </div>
    );
  }

  if (!roomState) {
    return (
      <div className="py-20 text-center text-sm text-zinc-400">
        Connecting to Battle Room <span className="font-mono text-white">{code}</span>...
      </div>
    );
  }

  if (roomState.status === 'finished') {
    return <JudgeVerdictModal state={roomState} onPlayAgain={() => navigate('/battle')} />;
  }

  if (roomState.status === 'waiting') {
    const shareUrl = window.location.href;
    return (
      <div className="mx-auto max-w-md space-y-5 rounded-3xl border border-zinc-800 bg-zinc-900/80 p-8 text-center">
        <p className="text-xs font-semibold uppercase tracking-widest text-emerald-400">
          Waiting for Opponent
        </p>
        <h2 className="font-mono text-4xl font-black tracking-widest text-white">
          {roomState.roomCode}
        </h2>
        <div className="mx-auto inline-block rounded-2xl bg-white p-4">
          <QRCodeSVG value={shareUrl} size={180} />
        </div>
        <p className="text-sm text-zinc-400">
          Have Player 2 scan this QR code or enter the code in the Battle Lobby!
        </p>
        <button
          type="button"
          onClick={handleCopyLink}
          className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-2 text-xs font-semibold text-zinc-200 hover:border-emerald-500/50"
        >
          <Copy className="h-3.5 w-3.5" />
          {copied ? 'Link Copied!' : 'Copy Invite Link'}
        </button>
      </div>
    );
  }

  if (roomState.status === 'judging') {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-fuchsia-500/30 bg-zinc-900/80 p-10 text-center">
        <Sparkles className="mx-auto h-10 w-10 animate-spin text-fuchsia-400" />
        <h2 className="mt-4 text-2xl font-bold text-white">AI Judge is Deliberating...</h2>
        <p className="mt-2 text-sm text-zinc-400">
          Gemini Vision is inspecting all 6 stickers from Rounds 1–3 to decide who brought the
          funniest heat.
        </p>
      </div>
    );
  }

  const activeRound = roomState.rounds[roomState.currentRound - 1];
  const amP1 = roomState.player1?.id === user?.id;
  const iAmLocked = amP1 ? roomState.player1?.locked : roomState.player2?.locked;
  const deck = deckTab === 'saved' ? savedStickers : trendingStickers;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/80 px-5 py-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
            Round {roomState.currentRound} of 3
          </span>
          <h2 className="mt-0.5 text-lg font-bold text-white">{activeRound?.scenario}</h2>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2 text-sm font-bold text-amber-300">
          <Clock className="h-4 w-4" />
          {activeRound?.revealed ? 'Revealed!' : `${secondsLeft}s`}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        {[
          {
            label: roomState.player1?.username || 'Player 1',
            locked: roomState.player1?.locked,
            img: activeRound?.p1ImageUrl,
            accent: 'border-emerald-500/40',
          },
          {
            label: roomState.player2?.username || 'Player 2',
            locked: roomState.player2?.locked,
            img: activeRound?.p2ImageUrl,
            accent: 'border-fuchsia-500/40',
          },
        ].map((slot) => (
          <div
            key={slot.label}
            className={`flex flex-col items-center justify-center rounded-3xl border bg-zinc-900/70 p-6 ${slot.accent}`}
          >
            <p className="text-sm font-bold text-white">{slot.label}</p>
            <div className="mt-4 flex h-40 w-40 items-center justify-center rounded-2xl bg-zinc-950 p-3">
              {activeRound?.revealed && slot.img ? (
                <motion.img
                  initial={{ scale: 0.4, rotate: -10, opacity: 0 }}
                  animate={{ scale: 1, rotate: 0, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                  src={resolveStickerUrl(slot.img)}
                  alt={slot.label}
                  className="h-full w-full object-contain"
                />
              ) : slot.locked ? (
                <div className="flex flex-col items-center gap-1.5 text-emerald-400">
                  <CheckCircle2 className="h-8 w-8" />
                  <span className="text-xs font-semibold">Locked In!</span>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-1.5 text-zinc-500">
                  <Lock className="h-6 w-6" />
                  <span className="text-xs">Picking...</span>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="space-y-3 rounded-3xl border border-zinc-800 bg-zinc-900/60 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-bold text-white">
            {iAmLocked ? 'Sticker locked! Waiting for reveal...' : 'Pick 1 Sticker for this Round'}
          </p>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setDeckTab('saved')}
              className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                deckTab === 'saved' ? 'bg-emerald-500 text-zinc-950' : 'bg-zinc-800 text-zinc-300'
              }`}
            >
              My Saved ({savedStickers.length})
            </button>
            <button
              type="button"
              onClick={() => setDeckTab('trending')}
              className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                deckTab === 'trending'
                  ? 'bg-emerald-500 text-zinc-950'
                  : 'bg-zinc-800 text-zinc-300'
              }`}
            >
              Trending Pool ({trendingStickers.length})
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 sm:grid-cols-5 md:grid-cols-6">
          {deck.map((s) => (
            <button
              key={s._id}
              type="button"
              disabled={iAmLocked || activeRound?.revealed}
              onClick={() => handlePickSticker(s._id)}
              className="sticker-checker flex aspect-square items-center justify-center rounded-2xl border border-zinc-800 p-2 transition hover:scale-105 hover:border-emerald-400 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <img
                src={resolveStickerUrl(s.imageUrl)}
                alt={s.title}
                className="h-full w-full object-contain"
              />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
