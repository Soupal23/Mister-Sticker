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
      <div className="glow-mint-soft mx-auto max-w-md rounded-3xl border border-[#2BF27A]/35 bg-[#161820] p-8 text-center">
        <h2 className="font-display text-xl font-extrabold text-white">Sign in to view your packs</h2>
        <p className="mt-2.5 text-sm text-zinc-400">
          Save trending stickers, organize battle decks, and link your WhatsApp number.
        </p>
        <Link
          to="/auth"
          className="glow-mint mt-6 inline-block rounded-full bg-[#2BF27A] px-6 py-2.5 text-xs font-extrabold text-[#08130C] transition hover:brightness-110"
        >
          Log In or Try Guest Demo
        </Link>
      </div>
    );
  }

  const activePack = packs.find((p) => p._id === activePackId) || packs[0];
  const isOnline = botStatus?.status === 'connected';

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

      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex items-center justify-between gap-4 rounded-3xl border border-[#262936] bg-[#161820] px-6 py-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
              Linked WhatsApp Number
            </p>
            <p className="mt-1 text-base font-extrabold text-white">
              {user.whatsappNumber ? `+${user.whatsappNumber}` : 'Not linked yet'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setWaModalOpen(true)}
            className="glow-mint flex items-center gap-1.5 rounded-full bg-[#2BF27A] px-5 py-2.5 text-xs font-extrabold text-[#08130C] transition hover:brightness-110"
          >
            <Phone className="h-3.5 w-3.5" />
            {user.whatsappNumber ? 'Change' : 'Link Now'}
          </button>
        </div>

        <div
          className={`flex items-center justify-between gap-4 rounded-3xl border px-6 py-5 ${
            isOnline
              ? 'glow-mint-soft border-[#2BF27A]/40 bg-[#141A1A]'
              : 'border-[#262936] bg-[#161820]'
          }`}
        >
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
              Baileys WhatsApp Bot Status
            </p>
            <p className="mt-1 text-base font-extrabold capitalize text-white">
              {botStatus?.status || 'checking...'}
            </p>
          </div>
          {isOnline ? (
            <span className="flex items-center gap-1.5 rounded-full border border-[#2BF27A]/60 bg-[#2BF27A]/10 px-4 py-1.5 text-xs font-bold text-[#2BF27A]">
              <Wifi className="h-3.5 w-3.5" /> Online
            </span>
          ) : (
            <span className="flex items-center gap-1.5 rounded-full border border-[#FACC15]/50 bg-[#FACC15]/10 px-4 py-1.5 text-xs font-bold text-[#FACC15]">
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
              className={`rounded-full px-4 py-2 text-xs font-bold transition ${
                activePack?._id === pack._id
                  ? 'glow-mint bg-[#2BF27A] text-[#08130C]'
                  : 'border border-[#262936] bg-[#161820] text-zinc-300 hover:border-zinc-500 hover:text-white'
              }`}
            >
              {pack.name} ({pack.stickerIds?.length || 0})
            </button>
          ))}
        </div>

        <form onSubmit={handleCreatePack} className="flex items-center gap-2">
          <input
            type="text"
            value={newPackName}
            onChange={(e) => setNewPackName(e.target.value)}
            placeholder="New pack name..."
            className="w-44 rounded-full border border-[#262936] bg-[#14161E] px-4 py-2 text-xs font-medium text-white placeholder-zinc-500 focus:border-[#E11D64] focus:outline-none sm:w-56"
          />
          <button
            type="submit"
            className="glow-magenta flex items-center gap-1.5 rounded-full bg-[#E11D64] px-4 py-2 text-xs font-bold text-white transition hover:brightness-110"
          >
            <FolderPlus className="h-3.5 w-3.5" />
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
        <div className="rounded-3xl border border-dashed border-[#262936] bg-[#14161E]/60 py-14 text-center">
          <p className="text-sm font-semibold text-zinc-300">This pack is empty.</p>
          <Link
            to="/"
            className="mt-3 inline-block text-xs font-bold text-[#2BF27A] hover:underline"
          >
            Browse Explore to save stickers →
          </Link>
        </div>
      )}

      <LinkWhatsAppModal isOpen={waModalOpen} onClose={() => setWaModalOpen(false)} />
    </div>
  );
}
