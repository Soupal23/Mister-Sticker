import { useState } from 'react';
import { Phone, X, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function LinkWhatsAppModal({ isOpen, onClose, onLinked }) {
  const { user, linkWhatsApp } = useAuth();
  const [phone, setPhone] = useState(user?.whatsappNumber || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const updated = await linkWhatsApp(phone);
      onLinked?.(updated);
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || 'Could not save WhatsApp number');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="glow-mint-soft w-full max-w-md rounded-3xl border border-[#2BF27A]/35 bg-[#161820] p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#2BF27A]/15 text-[#2BF27A]">
              <Phone className="h-4 w-4" />
            </span>
            <h2 className="font-display text-base font-bold text-white">Link Your WhatsApp</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#262936] bg-[#11131A] text-zinc-400 transition hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-zinc-400">
          Enter your WhatsApp number with country code once. Whenever you click{' '}
          <span className="font-semibold text-[#2BF27A]">Save to WA</span>, our bot drops the exact{' '}
          <code className="font-mono text-xs text-zinc-200">.webp</code> sticker straight into your
          chat so you can tap <span className="text-zinc-200">Add to Favorites</span>.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              WhatsApp Number (with country code)
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. 919876543210"
              required
              className="mt-2 w-full rounded-full border border-[#262936] bg-[#11131A] px-4 py-2.5 font-mono text-sm text-white placeholder-zinc-500 focus:border-[#2BF27A] focus:outline-none"
            />
          </div>

          {error && <p className="text-sm text-rose-400">{error}</p>}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-[#262936] bg-[#11131A] px-4 py-2 text-xs font-semibold text-zinc-300 transition hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="glow-mint flex items-center gap-1.5 rounded-full bg-[#2BF27A] px-5 py-2 text-xs font-bold text-[#08130C] transition hover:brightness-110 disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              {saving ? 'Linking...' : 'Save Number'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
