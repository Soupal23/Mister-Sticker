import { useState } from 'react';
import { Heart, BookmarkPlus, Send, Check, Trash2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { api, resolveStickerUrl } from '../lib/api';
import { useAuth } from '../context/AuthContext';

const SOURCE_BADGES = {
  telegram: {
    label: 'Telegram',
    cls: 'bg-[#FACC15] text-[#0E0F14] border-transparent',
  },
  reddit: {
    label: 'Reddit',
    cls: 'bg-[#E11D64] text-white border-transparent',
  },
  ai: {
    label: 'AI Studio',
    cls: 'bg-[#FACC15] text-[#0E0F14] border-transparent',
  },
  community: {
    label: 'Community',
    cls: 'bg-[#2BF27A]/15 text-[#2BF27A] border-[#2BF27A]/50',
  },
};

export default function StickerCard({
  sticker,
  onNeedAuth,
  onNeedWhatsApp,
  onNotify,
  onRemoveFromPack,
}) {
  const { user } = useAuth();
  const [likes, setLikes] = useState(sticker.likesCount || 0);
  const [liked, setLiked] = useState(
    Boolean(user && sticker.likedBy?.some((id) => String(id) === String(user.id)))
  );
  const [saved, setSaved] = useState(false);
  const [sending, setSending] = useState(false);

  const badge = SOURCE_BADGES[sticker.source] || SOURCE_BADGES.community;
  const isPackMode = Boolean(onRemoveFromPack);

  async function handleLike() {
    if (!user) return onNeedAuth?.();
    try {
      const { data } = await api.post(`/stickers/${sticker._id}/like`);
      setLiked(data.liked);
      setLikes(data.likesCount);
    } catch (err) {
      onNotify?.(err.response?.data?.error || 'Could not like sticker', 'error');
    }
  }

  async function handleSavePack() {
    if (!user) return onNeedAuth?.();
    try {
      await api.post('/packs/save-sticker', { stickerId: sticker._id });
      setSaved(true);
      onNotify?.('Saved to your Favorites pack!', 'success');
    } catch (err) {
      onNotify?.(err.response?.data?.error || 'Could not save sticker', 'error');
    }
  }

  async function handleSendWhatsApp() {
    if (!user) return onNeedAuth?.();
    if (!user.whatsappNumber) {
      return onNeedWhatsApp?.(sticker._id);
    }

    setSending(true);
    try {
      const { data } = await api.post('/whatsapp/send-sticker', { stickerId: sticker._id });
      onNotify?.(data.message || 'Sent to WhatsApp!', 'success');
    } catch (err) {
      if (err.response?.data?.needsPhoneLink) {
        onNeedWhatsApp?.(sticker._id);
      } else {
        onNotify?.(err.response?.data?.error || 'Could not send to WhatsApp', 'error');
      }
    } finally {
      setSending(false);
    }
  }

  const subtitle = isPackMode
    ? '512×512 WebP'
    : [sticker.packTitle, sticker.category].filter(Boolean).join(' · ') || '512×512 WebP';

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="group flex flex-col rounded-3xl border border-[#262936] bg-[#161820] p-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#2BF27A]/45"
    >
      <div className="sticker-checker relative flex aspect-square items-center justify-center overflow-hidden rounded-2xl border border-[#222532] p-4">
        {!isPackMode && (
          <span
            className={`absolute left-2.5 top-2.5 z-10 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${badge.cls}`}
          >
            {badge.label}
          </span>
        )}

        <img
          src={resolveStickerUrl(sticker.imageUrl)}
          alt={sticker.title}
          loading="lazy"
          className="h-full w-full object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.55)] transition duration-200 group-hover:scale-105"
        />
      </div>

      <div className="mt-3 flex flex-1 flex-col justify-between gap-3 px-0.5">
        <div>
          <p className="truncate text-sm font-bold text-white" title={sticker.title}>
            {sticker.title}
          </p>
          <p className="mt-0.5 truncate text-[11px] font-medium text-zinc-500">{subtitle}</p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleSendWhatsApp}
            disabled={sending}
            className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#2BF27A] px-3 text-xs font-extrabold text-[#08130C] transition hover:brightness-110 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{sending ? 'Sending...' : 'Save to WA'}</span>
          </button>

          {isPackMode ? (
            <button
              type="button"
              onClick={() => onRemoveFromPack(sticker._id)}
              title="Remove from pack"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#262936] bg-[#11131A] text-zinc-400 transition hover:border-rose-500/50 hover:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handleSavePack}
                title="Save to pack"
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition ${
                  saved
                    ? 'border-[#2BF27A]/50 bg-[#2BF27A]/15 text-[#2BF27A]'
                    : 'border-[#262936] bg-[#11131A] text-zinc-400 hover:border-zinc-600 hover:text-white'
                }`}
              >
                {saved ? <Check className="h-3.5 w-3.5" /> : <BookmarkPlus className="h-3.5 w-3.5" />}
              </button>

              <button
                type="button"
                onClick={handleLike}
                className={`flex h-9 shrink-0 items-center gap-1 rounded-full border px-2.5 text-xs font-semibold transition ${
                  liked
                    ? 'border-[#E11D64]/60 bg-[#E11D64]/15 text-[#FF4D8D]'
                    : 'border-[#262936] bg-[#11131A] text-zinc-300 hover:border-zinc-600 hover:text-white'
                }`}
              >
                <Heart className={`h-3.5 w-3.5 ${liked ? 'fill-current' : ''}`} />
                <span>{likes}</span>
              </button>
            </>
          )}
        </div>
      </div>
    </motion.div>
  );
}
