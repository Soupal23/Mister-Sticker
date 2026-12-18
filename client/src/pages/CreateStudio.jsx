import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, Send, BookmarkPlus, Wand2, Check } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import WhatsAppPreview from '../components/WhatsAppPreview';
import LinkWhatsAppModal from '../components/LinkWhatsAppModal';

const STYLES = ['Cartoon', '3D Clay', 'Anime', 'Classic Meme', 'Pixel Art'];

const SAMPLE_PROMPTS = [
  'grumpy cat drinking masala chai wearing sunglasses',
  'sleepy engineering student hugging a laptop at 3am',
  'dramatic dog shocked at exam timetable',
  'happy frog celebrating fixing a bug on first try',
];

export default function CreateStudio() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState('Cartoon');
  const [topCaption, setTopCaption] = useState('');
  const [bottomCaption, setBottomCaption] = useState('');
  const [generating, setGenerating] = useState(false);
  const [sticker, setSticker] = useState(null);
  const [usedFallback, setUsedFallback] = useState(false);
  const [saved, setSaved] = useState(false);
  const [sending, setSending] = useState(false);
  const [waModalOpen, setWaModalOpen] = useState(false);
  const [toast, setToast] = useState(null);

  function showToast(message, type = 'success') {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  }

  async function handleGenerate(e) {
    e.preventDefault();
    if (!user) return navigate('/auth');
    if (prompt.trim().length < 3) return;

    setGenerating(true);
    setSaved(false);
    try {
      const { data } = await api.post('/stickers/generate', {
        prompt,
        style,
        topCaption,
        bottomCaption,
      });
      setSticker(data.sticker);
      setUsedFallback(Boolean(data.usedFallback));
      showToast('Sticker generated & formatted to 512×512 WebP!');
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not generate sticker', 'error');
    } finally {
      setGenerating(false);
    }
  }

  async function handleSavePack() {
    if (!sticker) return;
    try {
      await api.post('/packs/save-sticker', { stickerId: sticker._id });
      setSaved(true);
      showToast('Saved to your Favorites pack!');
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not save sticker', 'error');
    }
  }

  async function handleSendWhatsApp() {
    if (!sticker) return;
    if (!user?.whatsappNumber) {
      setWaModalOpen(true);
      return;
    }

    setSending(true);
    try {
      const { data } = await api.post('/whatsapp/send-sticker', { stickerId: sticker._id });
      showToast(data.message || 'Sent to your WhatsApp!');
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not send to WhatsApp', 'error');
    } finally {
      setSending(false);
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

      <div>
        <div className="inline-flex items-center gap-1.5 rounded-full bg-fuchsia-500/15 px-3 py-1 text-xs font-semibold text-fuchsia-300">
          <Sparkles className="h-3.5 w-3.5" />
          Prompt-to-WhatsApp Sticker
        </div>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
          AI Sticker Studio
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Can&apos;t find the exact reaction you want? Describe it and we&apos;ll cut it out, size
          it to 512×512 WebP, and push it straight to your WhatsApp.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleGenerate}
          className="space-y-5 rounded-3xl border border-zinc-800 bg-zinc-900/70 p-6 lg:col-span-7"
        >
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Describe Your Sticker
            </label>
            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g. a dramatic cat sipping iced coffee with sunglasses"
              required
              className="mt-2 w-full rounded-2xl border border-zinc-700 bg-zinc-950 p-3.5 text-sm text-white placeholder-zinc-500 focus:border-fuchsia-500 focus:outline-none"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {SAMPLE_PROMPTS.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => setPrompt(sample)}
                  className="rounded-full border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-[11px] text-zinc-400 transition hover:border-fuchsia-500/40 hover:text-zinc-200"
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Art Style
            </label>
            <div className="mt-2 flex flex-wrap gap-2">
              {STYLES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStyle(s)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    style === s
                      ? 'bg-fuchsia-500 text-zinc-950'
                      : 'border border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-700'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-zinc-400">
                Top Caption (optional)
              </label>
              <input
                type="text"
                value={topCaption}
                onChange={(e) => setTopCaption(e.target.value)}
                placeholder="ME EVERY MONDAY"
                maxLength={28}
                className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white placeholder-zinc-600 focus:border-fuchsia-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-400">
                Bottom Caption (optional)
              </label>
              <input
                type="text"
                value={bottomCaption}
                onChange={(e) => setBottomCaption(e.target.value)}
                placeholder="NO THOUGHTS"
                maxLength={28}
                className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white placeholder-zinc-600 focus:border-fuchsia-500 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={generating}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-fuchsia-500 to-emerald-400 py-3 text-sm font-bold text-zinc-950 transition hover:opacity-95 disabled:opacity-50"
          >
            <Wand2 className={`h-4 w-4 ${generating ? 'animate-spin' : ''}`} />
            {generating ? 'Generating 512×512 WebP...' : 'Generate Sticker'}
          </button>
        </form>

        <div className="space-y-4 lg:col-span-5">
          <WhatsAppPreview
            imageUrl={sticker?.imageUrl}
            caption={
              usedFallback
                ? 'Demo card mode (add GEMINI_API_KEY in server/.env for full AI art)'
                : sticker
                ? 'WhatsApp-ready 512×512 transparent .webp'
                : ''
            }
          />

          {sticker && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleSendWhatsApp}
                disabled={sending}
                className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-emerald-500 py-3 text-sm font-bold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                {sending ? 'Sending...' : 'Save to WhatsApp'}
              </button>

              <button
                type="button"
                onClick={handleSavePack}
                className={`flex items-center gap-1.5 rounded-2xl border px-4 py-3 text-sm font-semibold transition ${
                  saved
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                    : 'border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-zinc-600'
                }`}
              >
                {saved ? <Check className="h-4 w-4" /> : <BookmarkPlus className="h-4 w-4" />}
                {saved ? 'Saved' : 'Save'}
              </button>
            </div>
          )}
        </div>
      </div>

      <LinkWhatsAppModal
        isOpen={waModalOpen}
        onClose={() => setWaModalOpen(false)}
        onLinked={handleSendWhatsApp}
      />
    </div>
  );
}
