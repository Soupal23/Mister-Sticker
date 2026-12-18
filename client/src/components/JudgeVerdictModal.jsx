import { useEffect } from 'react';
import { Trophy, Sparkles, RotateCcw } from 'lucide-react';
import confetti from 'canvas-confetti';
import { motion } from 'framer-motion';
import { resolveStickerUrl } from '../lib/api';

export default function JudgeVerdictModal({ state, onPlayAgain }) {
  const verdict = state?.verdict;

  useEffect(() => {
    if (!verdict) return;
    confetti({
      particleCount: 90,
      spread: 75,
      origin: { y: 0.6 },
    });
  }, [verdict]);

  if (!verdict) return null;

  const p1Name = state.player1?.username || 'Player 1';
  const p2Name = state.player2?.username || 'Player 2';
  const winnerName =
    verdict.winnerSlot === 'player1'
      ? p1Name
      : verdict.winnerSlot === 'player2'
      ? p2Name
      : 'It’s a Draw!';

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      className="space-y-6 rounded-3xl border border-amber-500/40 bg-gradient-to-b from-zinc-900 to-zinc-950 p-6 shadow-2xl"
    >
      <div className="text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-400">
          <Trophy className="h-7 w-7" />
        </div>
        <p className="mt-3 text-xs font-semibold uppercase tracking-widest text-amber-400">
          AI Judge Final Verdict
        </p>
        <h2 className="mt-1 text-3xl font-extrabold text-white">
          {verdict.winnerSlot === 'draw' ? 'Dead Heat Draw!' : `${winnerName} Wins!`}
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-sm text-zinc-300">{verdict.finalVerdict}</p>

        <div className="mt-4 inline-flex items-center gap-6 rounded-2xl border border-zinc-800 bg-zinc-900/90 px-6 py-3">
          <div>
            <p className="text-xs text-zinc-400">{p1Name}</p>
            <p className="text-2xl font-black text-emerald-400">{verdict.player1TotalScore}</p>
          </div>
          <span className="text-xs font-bold text-zinc-600">VS</span>
          <div>
            <p className="text-xs text-zinc-400">{p2Name}</p>
            <p className="text-2xl font-black text-fuchsia-400">{verdict.player2TotalScore}</p>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        {(verdict.roundResults || []).map((rr) => {
          const roundData = state.rounds?.find((r) => r.roundNumber === rr.roundNumber);
          return (
            <div
              key={rr.roundNumber}
              className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                  Round {rr.roundNumber}
                  {verdict.mvpRound === rr.roundNumber && (
                    <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] text-amber-300">
                      <Sparkles className="h-3 w-3" /> MVP Round
                    </span>
                  )}
                </span>
                <span className="text-xs font-semibold text-zinc-300">
                  {p1Name}: <strong className="text-emerald-400">{rr.player1Score}/10</strong> ·{' '}
                  {p2Name}: <strong className="text-fuchsia-400">{rr.player2Score}/10</strong>
                </span>
              </div>

              {roundData?.scenario && (
                <p className="mt-1 text-xs text-zinc-500">{roundData.scenario}</p>
              )}

              <div className="mt-3 grid grid-cols-2 gap-3">
                <div className="flex flex-col items-center rounded-xl bg-zinc-950 p-2">
                  {roundData?.p1ImageUrl && (
                    <img
                      src={resolveStickerUrl(roundData.p1ImageUrl)}
                      alt="P1 sticker"
                      className="h-24 w-24 object-contain"
                    />
                  )}
                  <span className="mt-1 text-[11px] text-zinc-400">{p1Name}</span>
                </div>
                <div className="flex flex-col items-center rounded-xl bg-zinc-950 p-2">
                  {roundData?.p2ImageUrl && (
                    <img
                      src={resolveStickerUrl(roundData.p2ImageUrl)}
                      alt="P2 sticker"
                      className="h-24 w-24 object-contain"
                    />
                  )}
                  <span className="mt-1 text-[11px] text-zinc-400">{p2Name}</span>
                </div>
              </div>

              <p className="mt-3 rounded-xl bg-zinc-950/80 px-3 py-2 text-xs italic text-zinc-300">
                “{rr.commentary}”
              </p>
            </div>
          );
        })}
      </div>

      <div className="flex justify-center">
        <button
          type="button"
          onClick={onPlayAgain}
          className="flex items-center gap-2 rounded-2xl bg-emerald-500 px-6 py-3 text-sm font-bold text-zinc-950 transition hover:bg-emerald-400"
        >
          <RotateCcw className="h-4 w-4" />
          Back to Battle Lobby
        </button>
      </div>
    </motion.div>
  );
}
