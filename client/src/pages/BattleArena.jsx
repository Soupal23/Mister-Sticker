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
      <div className="mx-auto max-w-md rounded-3xl border border-[#E11D64]/45 bg-[#161820] p-8 text-center">
        <p className="text-base font-bold text-rose-300">{error}</p>
        <button
          type="button"
          onClick={() => navigate('/battle')}
          className="glow-mint mt-5 rounded-full bg-[#2BF27A] px-6 py-2.5 text-xs font-extrabold text-[#08130C]"
        >
          Back to Lobby
        </button>
      </div>
    );
  }

  if (!roomState) {
    return (
      <div className="py-20 text-center text-sm text-zinc-400">
        Connecting to Battle Room <span className="font-mono font-bold text-[#2BF27A]">{code}</span>
        ...
      </div>
    );
  }

  if (roomState.status === 'finished') {
    return <JudgeVerdictModal state={roomState} onPlayAgain={() => navigate('/battle')} />;
  }

  if (roomState.status === 'waiting') {
    const shareUrl = window.location.href;
    return (
      <div className="glow-mint-soft mx-auto max-w-md space-y-5 rounded-3xl border border-[#2BF27A]/40 bg-[#161820] p-8 text-center">
        <span className="inline-block rounded-full bg-[#FACC15] px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#0E0F14]">
          Waiting for Opponent
        </span>
        <h2 className="font-mono text-4xl font-extrabold tracking-widest text-white">
          {roomState.roomCode}
        </h2>
        <div className="mx-auto inline-block rounded-2xl bg-white p-4 shadow-xl">
          <QRCodeSVG value={shareUrl} size={180} />
        </div>
        <p className="text-sm text-zinc-400">
          Have Player 2 scan this QR code or enter the code in the Battle Lobby!
        </p>
        <button
          type="button"
          onClick={handleCopyLink}
          className="inline-flex items-center gap-2 rounded-full border border-[#262936] bg-[#11131A] px-5 py-2.5 text-xs font-bold text-zinc-200 transition hover:border-[#2BF27A]/60 hover:text-[#2BF27A]"
        >
          <Copy className="h-3.5 w-3.5" />
          {copied ? 'Link Copied!' : 'Copy Invite Link'}
        </button>
      </div>
    );
  }

  if (roomState.status === 'judging') {
    return (
      <div className="glow-magenta-soft mx-auto max-w-lg rounded-3xl border border-[#E11D64]/45 bg-[#161820] p-10 text-center">
        <Sparkles className="mx-auto h-10 w-10 animate-spin text-[#FACC15]" />
        <h2 className="font-display mt-4 text-xl font-extrabold text-white">
          AI Judge is Deliberating...
        </h2>
        <p className="mt-2 text-sm text-zinc-400">
          <span className="font-semibold text-[#FACC15]">Gemini Vision</span> is inspecting all 6
          stickers from Rounds 1–3 to decide who brought the funniest heat.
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
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#262936] bg-[#161820] px-6 py-4">
        <div>
          <span className="inline-block rounded-full bg-[#2BF27A]/15 px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[#2BF27A]">
            Round {roomState.currentRound} of 3
          </span>
          <h2 className="font-display mt-1.5 text-base font-bold text-white sm:text-lg">
            {activeRound?.scenario}
          </h2>
        </div>

        <div className="flex items-center gap-2 rounded-full border border-[#FACC15]/40 bg-[#FACC15]/10 px-4 py-2 font-mono text-sm font-extrabold text-[#FACC15]">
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
            accent: 'border-[#2BF27A]/45 glow-mint-soft',
            badge: 'text-[#2BF27A]',
          },
          {
            label: roomState.player2?.username || 'Player 2',
            locked: roomState.player2?.locked,
            img: activeRound?.p2ImageUrl,
            accent: 'border-[#E11D64]/45 glow-magenta-soft',
            badge: 'text-[#FF4D8D]',
          },
        ].map((slot) => (
          <div
            key={slot.label}
            className={`flex flex-col items-center justify-center rounded-3xl border bg-[#161820] p-6 ${slot.accent}`}
          >
            <p className={`text-sm font-extrabold ${slot.badge}`}>{slot.label}</p>
            <div className="sticker-checker mt-4 flex h-40 w-40 items-center justify-center rounded-2xl border border-[#262936] p-3">
              {activeRound?.revealed && slot.img ? (
                <motion.img
                  initial={{ scale: 0.4, rotate: -10, opacity: 0 }}
                  animate={{ scale: 1, rotate: 0, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                  src={resolveStickerUrl(slot.img)}
                  alt={slot.label}
                  className="h-full w-full object-contain drop-shadow-lg"
                />
              ) : slot.locked ? (
                <div className="flex flex-col items-center gap-1.5 text-[#2BF27A]">
                  <CheckCircle2 className="h-8 w-8" />
                  <span className="text-xs font-bold">Locked In!</span>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-1.5 text-zinc-500">
                  <Lock className="h-6 w-6" />
                  <span className="text-xs font-medium">Picking...</span>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="space-y-4 rounded-3xl border border-[#262936] bg-[#161820] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-bold text-white">
            {iAmLocked ? 'Sticker locked! Waiting for reveal...' : 'Pick 1 Sticker for this Round'}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setDeckTab('saved')}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                deckTab === 'saved'
                  ? 'glow-mint bg-[#2BF27A] text-[#08130C]'
                  : 'border border-[#262936] bg-[#11131A] text-zinc-300 hover:text-white'
              }`}
            >
              My Saved ({savedStickers.length})
            </button>
            <button
              type="button"
              onClick={() => setDeckTab('trending')}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                deckTab === 'trending'
                  ? 'glow-mint bg-[#2BF27A] text-[#08130C]'
                  : 'border border-[#262936] bg-[#11131A] text-zinc-300 hover:text-white'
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
              className="sticker-checker flex aspect-square items-center justify-center rounded-2xl border border-[#262936] p-2.5 transition hover:scale-105 hover:border-[#2BF27A] disabled:cursor-not-allowed disabled:opacity-45"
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
