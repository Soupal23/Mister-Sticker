import { useState } from 'react';
import { Download, X } from 'lucide-react';
import { api } from '../lib/api';

export default function ImportTelegramModal({ isOpen, onClose, onImported }) {
  const [packInput, setPackInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  if (!isOpen) return null;

  async function handleImport(e) {
    e.preventDefault();
    setError('');
    setResult(null);
    setLoading(true);
    try {
      const { data } = await api.post('/stickers/import-telegram', {
        packUrlOrName: packInput,
        limit: 15,
      });
      setResult(data);
      onImported?.(data);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not import Telegram pack');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="glow-magenta-soft w-full max-w-md rounded-3xl border border-[#E11D64]/40 bg-[#161820] p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#E11D64]/15 text-[#E11D64]">
              <Download className="h-4 w-4" />
            </span>
            <h2 className="font-display text-base font-bold text-white">Import Telegram Pack</h2>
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
          Paste any public <code className="font-mono text-xs text-zinc-200">t.me/addstickers/...</code>{' '}
          link or pack short name. We pull static stickers, normalize them to{' '}
          <span className="font-semibold text-[#2BF27A]">512×512 WebP</span>, and drop them into the
          trending feed.
        </p>

        <form onSubmit={handleImport} className="mt-5 space-y-4">
          <input
            type="text"
            value={packInput}
            onChange={(e) => setPackInput(e.target.value)}
            placeholder="https://t.me/addstickers/Animals"
            required
            className="w-full rounded-full border border-[#262936] bg-[#11131A] px-4 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-[#E11D64] focus:outline-none"
          />

          {error && <p className="text-sm text-rose-400">{error}</p>}
          {result && (
            <div className="rounded-2xl border border-[#2BF27A]/35 bg-[#2BF27A]/10 p-3 text-sm text-[#2BF27A]">
              Imported <strong>{result.importedCount}</strong> stickers from{' '}
              <strong>{result.packTitle}</strong> ({result.skippedCount} already existed).
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-[#262936] bg-[#11131A] px-4 py-2 text-xs font-semibold text-zinc-300 transition hover:text-white"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={loading}
              className="glow-magenta rounded-full bg-[#E11D64] px-5 py-2 text-xs font-bold text-white transition hover:brightness-110 disabled:opacity-50"
            >
              {loading ? 'Importing...' : 'Import Pack'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
