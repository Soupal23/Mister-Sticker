import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Download, RefreshCw, Flame } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import StickerCard from '../components/StickerCard';
import ImportTelegramModal from '../components/ImportTelegramModal';
import LinkWhatsAppModal from '../components/LinkWhatsAppModal';

const SOURCES = [
  { id: 'all', label: 'All Trending' },
  { id: 'telegram', label: 'Telegram' },
  { id: 'reddit', label: 'Reddit Memes' },
  { id: 'ai', label: 'AI Studio' },
  { id: 'community', label: 'Community' },
];

const CATEGORIES = ['All', 'College Life', 'Desi Memes', 'Memes', 'Reactions', 'Anime'];

export default function Explore() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [stickers, setStickers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [source, setSource] = useState('all');
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [toast, setToast] = useState(null);
  const [tgModalOpen, setTgModalOpen] = useState(false);
  const [waModalOpen, setWaModalOpen] = useState(false);
  const [pendingStickerId, setPendingStickerId] = useState(null);
  const [ingesting, setIngesting] = useState(false);

  function showToast(message, type = 'success') {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  }

  async function fetchStickers() {
    setLoading(true);
    try {
      const { data } = await api.get('/stickers/trending', {
        params: { source, category, q: query },
      });
      setStickers(data.stickers || []);
    } catch (_err) {
      showToast('Could not load stickers. Is the server running?', 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(fetchStickers, 200);
    return () => clearTimeout(timer);
  }, [source, category, query]);

  async function handleRunIngest() {
    if (!user) return navigate('/auth');
    setIngesting(true);
    try {
      const { data } = await api.post('/stickers/ingest/run');
      const tg = data?.summary?.telegram;
      const rd = data?.summary?.reddit;
      const messages = [];
      if (tg?.skipped) messages.push('Telegram skipped (add TELEGRAM_BOT_TOKEN)');
      else messages.push('Telegram synced');
      if (rd?.skipped) messages.push('Reddit skipped (add REDDIT_CLIENT_ID/SECRET)');
      else messages.push('Reddit synced');

      const bothSkipped = tg?.skipped && rd?.skipped;
      showToast(messages.join(' · '), bothSkipped ? 'error' : 'success');
      fetchStickers();
    } catch (err) {
      showToast(err.response?.data?.error || 'Ingest failed', 'error');
    } finally {
      setIngesting(false);
    }
  }

  async function handleWhatsAppLinked() {
    if (!pendingStickerId) return;
    const id = pendingStickerId;
    setPendingStickerId(null);
    try {
      const { data } = await api.post('/whatsapp/send-sticker', { stickerId: id });
      showToast(data.message || 'Sent to WhatsApp!');
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not send sticker', 'error');
    }
  }

  return (
    <div className="space-y-6">
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 rounded-2xl border px-4 py-3 text-sm font-semibold shadow-2xl backdrop-blur ${
            toast.type === 'error'
              ? 'border-[#E11D64]/50 bg-[#231019]/95 text-rose-200'
              : 'border-[#2BF27A]/50 bg-[#10241A]/95 text-[#2BF27A]'
          }`}
        >
          {toast.message}
        </div>
      )}

      <section className="glow-mint-soft relative overflow-hidden rounded-3xl border border-[#2BF27A]/40 bg-gradient-to-br from-[#161922] via-[#151820] to-[#11211A] p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FACC15] px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#0E0F14]">
              <Flame className="h-3.5 w-3.5 fill-current" />
              Live Internet Drop · 512×512 WebP
            </div>
            <h1 className="font-display mt-4 text-2xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">
              Trending
              <br />
              WhatsApp Stickers
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-zinc-400">
              Browse viral Telegram packs, Reddit meme cutouts, and AI creations. Hit{' '}
              <span className="font-semibold text-[#2BF27A]">Save to WA</span> and our bot drops the
              sticker straight into your chat.
            </p>
          </div>

          <div className="flex flex-row flex-wrap gap-2.5 md:flex-col md:items-end">
            <button
              type="button"
              onClick={() => (user ? setTgModalOpen(true) : navigate('/auth'))}
              className="glow-magenta flex items-center justify-center gap-2 rounded-full bg-[#E11D64] px-5 py-2.5 text-xs font-bold text-white transition hover:brightness-110"
            >
              <Download className="h-4 w-4" />
              Import Telegram Pack
            </button>
            <button
              type="button"
              onClick={handleRunIngest}
              disabled={ingesting}
              className="flex items-center justify-center gap-2 rounded-full border border-[#262936] bg-[#11131A] px-5 py-2.5 text-xs font-semibold text-zinc-200 transition hover:border-zinc-500 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${ingesting ? 'animate-spin' : ''}`} />
              {ingesting ? 'Syncing...' : 'Sync Trends'}
            </button>
          </div>
        </div>
      </section>

      <div className="space-y-3">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap gap-2">
            {SOURCES.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSource(tab.id)}
                className={`rounded-full px-4 py-2 text-xs font-bold transition ${
                  source === tab.id
                    ? 'glow-mint bg-[#2BF27A] text-[#08130C]'
                    : 'border border-[#262936] bg-[#161820] text-zinc-300 hover:border-zinc-600 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search memes, college, anime..."
              className="w-full rounded-full border border-[#262936] bg-[#14161E] py-2 pl-10 pr-4 text-xs font-medium text-white placeholder-zinc-500 focus:border-[#2BF27A] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-full border px-3.5 py-1 text-xs font-bold transition ${
                category === cat
                  ? 'border-[#FACC15] bg-[#FACC15] text-[#0E0F14]'
                  : 'border-[#262936] bg-[#14161E] text-zinc-400 hover:border-zinc-600 hover:text-zinc-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="aspect-[4/5] animate-pulse rounded-3xl border border-[#262936] bg-[#161820]"
            />
          ))}
        </div>
      ) : stickers.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#262936] bg-[#14161E]/60 py-16 text-center">
          <p className="text-sm font-semibold text-zinc-300">No stickers found for this filter yet.</p>
          <p className="mt-1 text-xs text-zinc-500">
            Try importing a Telegram pack or generating one in AI Studio!
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
          {stickers.map((sticker) => (
            <StickerCard
              key={sticker._id}
              sticker={sticker}
              onNeedAuth={() => navigate('/auth')}
              onNeedWhatsApp={(id) => {
                setPendingStickerId(id);
                setWaModalOpen(true);
              }}
              onNotify={showToast}
            />
          ))}
        </div>
      )}

      <ImportTelegramModal
        isOpen={tgModalOpen}
        onClose={() => setTgModalOpen(false)}
        onImported={() => fetchStickers()}
      />
      <LinkWhatsAppModal
        isOpen={waModalOpen}
        onClose={() => setWaModalOpen(false)}
        onLinked={handleWhatsAppLinked}
      />
    </div>
  );
}
