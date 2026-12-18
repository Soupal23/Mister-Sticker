import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FolderPlus, Phone, Wifi, WifiOff } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import StickerCard from '../components/StickerCard';
import LinkWhatsAppModal from '../components/LinkWhatsAppModal';

export default function MyPacks() {
  const { user } = useAuth();
  const [packs, setPacks] = useState([]);
  const [activePackId, setActivePackId] = useState(null);
  const [newPackName, setNewPackName] = useState('');
  const [botStatus, setBotStatus] = useState(null);
  const [waModalOpen, setWaModalOpen] = useState(false);
  const [toast, setToast] = useState(null);

  function showToast(message, type = 'success') {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  }

  async function loadPacks() {
    if (!user) return;
    try {
      const { data } = await api.get('/packs');
      setPacks(data.packs || []);
      if (!activePackId && data.packs?.length) {
        setActivePackId(data.packs[0]._id);
      }
    } catch (_err) {
      showToast('Could not load your packs', 'error');
    }
  }

  useEffect(() => {
    loadPacks();
    api
      .get('/whatsapp/status')
      .then((res) => setBotStatus(res.data))
      .catch(() => {});
  }, [user]);

  async function handleCreatePack(e) {
    e.preventDefault();
    if (!newPackName.trim()) return;
    try {
      const { data } = await api.post('/packs', { name: newPackName });
      setPacks((prev) => [...prev, data.pack]);
      setActivePackId(data.pack._id);
      setNewPackName('');
      showToast(`Created pack "${data.pack.name}"`);
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not create pack', 'error');
    }
  }

  async function handleRemoveSticker(stickerId) {
    if (!activePackId) return;
    try {
      const { data } = await api.delete(`/packs/${activePackId}/stickers/${stickerId}`);
      setPacks((prev) => prev.map((p) => (p._id === data.pack._id ? data.pack : p)));
      showToast('Removed sticker from pack');
    } catch (_err) {
      showToast('Could not remove sticker', 'error');
    }
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-zinc-800 bg-zinc-900/60 p-8 text-center">
        <h2 className="text-xl font-bold text-white">Sign in to view your packs</h2>
        <p className="mt-2 text-sm text-zinc-400">
          Save trending stickers, organize battle decks, and link your WhatsApp number.
        </p>
        <Link
          to="/auth"
          className="mt-5 inline-block rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400"
        >
          Log In or Try Guest Demo
        </Link>
      </div>
    );
  }

  const activePack = packs.find((p) => p._id === activePackId) || packs[0];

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

      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex items-center justify-between rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">
              Linked WhatsApp Number
            </p>
            <p className="mt-1 text-base font-semibold text-white">
              {user.whatsappNumber ? `+${user.whatsappNumber}` : 'Not linked yet'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setWaModalOpen(true)}
            className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
          >
            <Phone className="h-3.5 w-3.5" />
            {user.whatsappNumber ? 'Change' : 'Link Now'}
          </button>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">
              Baileys WhatsApp Bot Status
            </p>
            <p className="mt-1 text-sm font-semibold capitalize text-white">
              {botStatus?.status || 'checking...'}
            </p>
          </div>
          {botStatus?.status === 'connected' ? (
            <span className="flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-400">
              <Wifi className="h-3.5 w-3.5" /> Online
            </span>
          ) : (
            <span className="flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-300">
              <WifiOff className="h-3.5 w-3.5" /> Not Connected
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {packs.map((pack) => (
            <button
              key={pack._id}
              type="button"
              onClick={() => setActivePackId(pack._id)}
              className={`rounded-xl px-3.5 py-2 text-sm font-medium transition ${
                activePack?._id === pack._id
                  ? 'bg-emerald-500 text-zinc-950'
                  : 'bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
              }`}
            >
              {pack.name} ({pack.stickerIds?.length || 0})
            </button>
          ))}
        </div>

        <form onSubmit={handleCreatePack} className="flex gap-2">
          <input
            type="text"
            value={newPackName}
            onChange={(e) => setNewPackName(e.target.value)}
            placeholder="New pack name..."
            className="rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
          />
          <button
            type="submit"
            className="flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-200 hover:border-emerald-500/50"
          >
            <FolderPlus className="h-4 w-4" />
            Create
          </button>
        </form>
      </div>

      {activePack?.stickerIds?.length ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
          {activePack.stickerIds.map((sticker) => (
            <StickerCard
              key={sticker._id}
              sticker={sticker}
              onNeedWhatsApp={() => setWaModalOpen(true)}
              onNotify={showToast}
              onRemoveFromPack={handleRemoveSticker}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-zinc-800 py-14 text-center">
          <p className="text-zinc-400">This pack is empty.</p>
          <Link
            to="/"
            className="mt-3 inline-block text-sm font-medium text-emerald-400 hover:underline"
          >
            Browse Explore to save stickers →
          </Link>
        </div>
      )}

      <LinkWhatsAppModal isOpen={waModalOpen} onClose={() => setWaModalOpen(false)} />
    </div>
  );
}
