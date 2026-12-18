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
      className="glow-acid-soft space-y-6 rounded-3xl border border-[#FACC15]/50 bg-[#161820] p-6 shadow-2xl sm:p-8"
    >
      <div className="text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#FACC15] text-[#0E0F14]">
          <Trophy className="h-7 w-7" />
        </div>
        <p className="mt-4 inline-block rounded-full bg-[#FACC15]/15 px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#FACC15]">
          AI Judge Final Verdict
        </p>
        <h2 className="font-display mt-3 text-2xl font-extrabold text-white sm:text-3xl">
          {verdict.winnerSlot === 'draw' ? 'Dead Heat Draw!' : `${winnerName} Wins!`}
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-zinc-300">
          {verdict.finalVerdict}
        </p>

        <div className="mt-5 inline-flex items-center gap-6 rounded-full border border-[#262936] bg-[#11131A] px-8 py-3">
          <div>
            <p className="text-xs font-semibold text-zinc-400">{p1Name}</p>
            <p className="font-mono text-2xl font-extrabold text-[#2BF27A]">
              {verdict.player1TotalScore}
            </p>
          </div>
          <span className="text-xs font-extrabold text-zinc-600">VS</span>
          <div>
            <p className="text-xs font-semibold text-zinc-400">{p2Name}</p>
            <p className="font-mono text-2xl font-extrabold text-[#FF4D8D]">
              {verdict.player2TotalScore}
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        {(verdict.roundResults || []).map((rr) => {
          const roundData = state.rounds?.find((r) => r.roundNumber === rr.roundNumber);
          return (
            <div
              key={rr.roundNumber}
              className="rounded-2xl border border-[#262936] bg-[#11131A] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-zinc-400">
                  Round {rr.roundNumber}
                  {verdict.mvpRound === rr.roundNumber && (
                    <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-[#FACC15] px-2.5 py-0.5 text-[10px] font-extrabold text-[#0E0F14]">
                      <Sparkles className="h-3 w-3" /> MVP Round
                    </span>
                  )}
                </span>
                <span className="font-mono text-xs font-bold text-zinc-300">
                  {p1Name}: <strong className="text-[#2BF27A]">{rr.player1Score}/10</strong> ·{' '}
                  {p2Name}: <strong className="text-[#FF4D8D]">{rr.player2Score}/10</strong>
                </span>
              </div>

              {roundData?.scenario && (
                <p className="mt-1 text-xs text-zinc-500">{roundData.scenario}</p>
              )}

              <div className="mt-3 grid grid-cols-2 gap-3">
                <div className="sticker-checker flex flex-col items-center rounded-2xl border border-[#222532] p-3">
                  {roundData?.p1ImageUrl && (
                    <img
                      src={resolveStickerUrl(roundData.p1ImageUrl)}
                      alt="P1 sticker"
                      className="h-24 w-24 object-contain"
                    />
                  )}
                  <span className="mt-1.5 text-[11px] font-bold text-[#2BF27A]">{p1Name}</span>
                </div>
                <div className="sticker-checker flex flex-col items-center rounded-2xl border border-[#222532] p-3">
                  {roundData?.p2ImageUrl && (
                    <img
                      src={resolveStickerUrl(roundData.p2ImageUrl)}
                      alt="P2 sticker"
                      className="h-24 w-24 object-contain"
                    />
                  )}
                  <span className="mt-1.5 text-[11px] font-bold text-[#FF4D8D]">{p2Name}</span>
                </div>
              </div>

              <p className="mt-3 rounded-2xl border border-[#222532] bg-[#161820] px-4 py-2.5 text-xs italic text-zinc-300">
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
          className="glow-mint flex items-center gap-2 rounded-full bg-[#2BF27A] px-7 py-3 text-xs font-extrabold text-[#08130C] transition hover:brightness-110"
        >
          <RotateCcw className="h-4 w-4" />
          Back to Battle Lobby
        </button>
      </div>
    </motion.div>
  );
}
