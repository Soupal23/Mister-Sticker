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
      <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-emerald-400">
            <Phone className="h-5 w-5" />
            <h2 className="text-lg font-semibold text-white">Link Your WhatsApp</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-2 text-sm text-zinc-400">
          Enter your WhatsApp number with country code once. Whenever you click{' '}
          <span className="font-medium text-emerald-400">Save to WhatsApp</span>, our bot sends the
          exact <code className="text-zinc-200">.webp</code> sticker straight to your chat so you
          can tap <span className="text-zinc-200">Add to Favorites</span>.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-medium uppercase tracking-wider text-zinc-400">
              WhatsApp Number (with country code)
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. 919876543210"
              required
              className="mt-1.5 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-2.5 text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          {error && <p className="text-sm text-rose-400">{error}</p>}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-sm font-medium text-zinc-400 hover:bg-zinc-800 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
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
