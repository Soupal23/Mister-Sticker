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
          className={`fixed bottom-5 right-5 z-50 rounded-xl border px-4 py-3 text-sm font-medium shadow-xl ${
            toast.type === 'error'
              ? 'border-rose-500/40 bg-rose-950/95 text-rose-200'
              : 'border-emerald-500/40 bg-emerald-950/95 text-emerald-200'
          }`}
        >
          {toast.message}
        </div>
      )}

      <section className="flex flex-col justify-between gap-4 rounded-3xl border border-zinc-800/80 bg-gradient-to-br from-zinc-900 via-zinc-900 to-emerald-950/30 p-6 md:flex-row md:items-center">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-400">
            <Flame className="h-3.5 w-3.5" />
            Live Internet Drop
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Trending WhatsApp Stickers
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Browse viral Telegram packs, Reddit meme cutouts, and AI creations. Hit{' '}
            <span className="font-medium text-emerald-400">Save to WA</span> and our bot messages
            the sticker straight to your phone.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => (user ? setTgModalOpen(true) : navigate('/auth'))}
            className="flex items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/15 px-3.5 py-2 text-xs font-semibold text-sky-300 transition hover:bg-sky-500/25"
          >
            <Download className="h-4 w-4" />
            Import Telegram Pack
          </button>
          <button
            type="button"
            onClick={handleRunIngest}
            disabled={ingesting}
            className="flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-zinc-200 transition hover:border-zinc-600 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${ingesting ? 'animate-spin' : ''}`} />
            {ingesting ? 'Syncing...' : 'Sync Trends'}
          </button>
        </div>
      </section>

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {SOURCES.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSource(tab.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                source === tab.id
                  ? 'bg-emerald-500 text-zinc-950'
                  : 'bg-zinc-900 text-zinc-400 hover:bg-zinc-800 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search memes, college, anime..."
            className="w-full rounded-xl border border-zinc-800 bg-zinc-900 py-2 pl-9 pr-3 text-sm text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
              category === cat
                ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="aspect-square animate-pulse rounded-2xl bg-zinc-900" />
          ))}
        </div>
      ) : stickers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-800 py-16 text-center">
          <p className="text-zinc-400">No stickers found for this filter yet.</p>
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
