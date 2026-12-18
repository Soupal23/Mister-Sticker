import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, Wand2, Paintbrush } from 'lucide-react';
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
    <div className="space-y-7">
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

      <div>
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#E11D64] px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-white">
          <Sparkles className="h-3.5 w-3.5" />
          Prompt-to-WhatsApp Sticker
        </div>
        <h1 className="font-display mt-3.5 text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
          AI Sticker Studio
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-400">
          Can&apos;t find the exact reaction you want? Describe it and we&apos;ll cut it out, size
          it to <span className="font-mono font-bold text-[#2BF27A]">512×512</span> WebP, and push
          it straight to your WhatsApp.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleGenerate}
          className="space-y-5 rounded-3xl border border-[#262936] bg-[#161820] p-6 lg:col-span-7"
        >
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-300">
              Describe Your Sticker
            </label>
            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="grumpy cat drinking masala chai wearing sunglasses"
              required
              className="mt-2.5 w-full rounded-2xl border border-[#262936] bg-[#11131A] p-4 text-sm text-white placeholder-zinc-500 focus:border-[#2BF27A] focus:outline-none"
            />
          </div>

          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
              Try a Viral Prompt
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {SAMPLE_PROMPTS.map((sample) => {
                const isSelected = prompt.trim() === sample;
                return (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => setPrompt(sample)}
                    className={`rounded-full border px-3 py-1.5 text-[11px] font-medium transition ${
                      isSelected
                        ? 'border-[#2BF27A]/60 bg-[#2BF27A]/10 text-[#2BF27A]'
                        : 'border-[#262936] bg-[#11131A] text-zinc-400 hover:border-zinc-600 hover:text-zinc-200'
                    }`}
                  >
                    {sample}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-300">
              Art Style
            </label>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {STYLES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStyle(s)}
                  className={`flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
                    style === s
                      ? 'glow-magenta bg-[#E11D64] text-white'
                      : 'border border-[#262936] bg-[#11131A] text-zinc-300 hover:border-zinc-500 hover:text-white'
                  }`}
                >
                  {style === s && <Paintbrush className="h-3.5 w-3.5" />}
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-zinc-300">
                Top Caption (optional)
              </label>
              <input
                type="text"
                value={topCaption}
                onChange={(e) => setTopCaption(e.target.value)}
                placeholder="ME EVERY MONDAY"
                maxLength={28}
                className="mt-1.5 w-full rounded-2xl border border-[#262936] bg-[#11131A] px-4 py-2.5 text-xs font-medium text-white placeholder-zinc-600 focus:border-[#2BF27A] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-300">
                Bottom Caption (optional)
              </label>
              <input
                type="text"
                value={bottomCaption}
                onChange={(e) => setBottomCaption(e.target.value)}
                placeholder="NO THOUGHTS"
                maxLength={28}
                className="mt-1.5 w-full rounded-2xl border border-[#262936] bg-[#11131A] px-4 py-2.5 text-xs font-medium text-white placeholder-zinc-600 focus:border-[#2BF27A] focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={generating}
            className="glow-mint flex w-full items-center justify-center gap-2 rounded-full bg-[#2BF27A] py-3.5 text-sm font-extrabold text-[#08130C] transition hover:brightness-110 disabled:opacity-50"
          >
            <Wand2 className={`h-4 w-4 ${generating ? 'animate-spin' : ''}`} />
            {generating ? 'Generating 512×512 WebP...' : 'Generate Sticker'}
          </button>
        </form>

        <div className="lg:col-span-5">
          <WhatsAppPreview
            imageUrl={sticker?.imageUrl}
            caption={
              usedFallback
                ? 'Demo card mode (add GEMINI_API_KEY)'
                : sticker
                ? '512×512 WebP Ready'
                : '512×512 WebP Ready'
            }
            onSendWhatsApp={handleSendWhatsApp}
            onSavePack={handleSavePack}
            sending={sending}
            saved={saved}
          />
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
