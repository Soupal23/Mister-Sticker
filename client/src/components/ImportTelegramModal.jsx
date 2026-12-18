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
      <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sky-400">
            <Download className="h-5 w-5" />
            <h2 className="text-lg font-semibold text-white">Import Telegram Pack</h2>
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
          Paste any public <code className="text-zinc-200">t.me/addstickers/...</code> link or pack
          short name. We automatically pull the static stickers, pad them to{' '}
          <span className="text-zinc-200">512×512 WebP</span>, and add them to the trending feed.
        </p>

        <form onSubmit={handleImport} className="mt-4 space-y-4">
          <input
            type="text"
            value={packInput}
            onChange={(e) => setPackInput(e.target.value)}
            placeholder="https://t.me/addstickers/Animals"
            required
            className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-sky-500 focus:outline-none"
          />

          {error && <p className="text-sm text-rose-400">{error}</p>}
          {result && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">
              Imported <strong>{result.importedCount}</strong> stickers from{' '}
              <strong>{result.packTitle}</strong> ({result.skippedCount} already existed).
            </div>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-sm font-medium text-zinc-400 hover:bg-zinc-800 hover:text-white"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-zinc-950 transition hover:bg-sky-400 disabled:opacity-50"
            >
              {loading ? 'Importing...' : 'Import Pack'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
