import { useState } from 'react';
import { Heart, BookmarkPlus, Send, Check, Trash2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { api, resolveStickerUrl } from '../lib/api';
import { useAuth } from '../context/AuthContext';

const SOURCE_BADGES = {
  telegram: { label: 'Telegram', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  reddit: { label: 'Reddit', cls: 'bg-orange-500/15 text-orange-300 border-orange-500/30' },
  ai: { label: 'AI Studio', cls: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30' },
  community: { label: 'Community', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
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

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="group flex flex-col overflow-hidden rounded-2xl border border-zinc-800/90 bg-zinc-900/70 transition hover:border-emerald-500/40"
    >
      <div className="sticker-checker relative flex aspect-square items-center justify-center p-4">
        <span
          className={`absolute left-2.5 top-2.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${badge.cls}`}
        >
          {badge.label}
        </span>

        {onRemoveFromPack && (
          <button
            type="button"
            onClick={() => onRemoveFromPack(sticker._id)}
            title="Remove from pack"
            className="absolute right-2.5 top-2.5 rounded-lg bg-zinc-950/80 p-1.5 text-zinc-400 opacity-0 transition hover:text-rose-400 group-hover:opacity-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}

        <img
          src={resolveStickerUrl(sticker.imageUrl)}
          alt={sticker.title}
          loading="lazy"
          className="h-full w-full object-contain drop-shadow-md transition duration-200 group-hover:scale-105"
        />
      </div>

      <div className="flex flex-1 flex-col justify-between gap-2.5 p-3">
        <div>
          <p className="truncate text-sm font-semibold text-white" title={sticker.title}>
            {sticker.title}
          </p>
          {sticker.packTitle && (
            <p className="truncate text-xs text-zinc-500">{sticker.packTitle}</p>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleSendWhatsApp}
            disabled={sending}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-2.5 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            {sending ? 'Sending...' : 'Save to WA'}
          </button>

          {!onRemoveFromPack && (
            <button
              type="button"
              onClick={handleSavePack}
              title="Save to pack"
              className={`rounded-xl border p-2 transition ${
                saved
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-white'
              }`}
            >
              {saved ? <Check className="h-3.5 w-3.5" /> : <BookmarkPlus className="h-3.5 w-3.5" />}
            </button>
          )}

          <button
            type="button"
            onClick={handleLike}
            className={`flex items-center gap-1 rounded-xl border px-2 py-2 text-xs font-medium transition ${
              liked
                ? 'border-rose-500/40 bg-rose-500/15 text-rose-400'
                : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-white'
            }`}
          >
            <Heart className={`h-3.5 w-3.5 ${liked ? 'fill-current' : ''}`} />
            {likes}
          </button>
        </div>
      </div>
    </motion.div>
  );
}
