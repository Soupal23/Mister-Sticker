import { Check, Send, BookmarkPlus } from 'lucide-react';
import { resolveStickerUrl } from '../lib/api';

export default function WhatsAppPreview({
  imageUrl,
  caption,
  onSendWhatsApp,
  onSavePack,
  sending,
  saved,
}) {
  return (
    <div className="glow-mint-soft flex h-full flex-col overflow-hidden rounded-3xl border border-[#2BF27A]/45 bg-[#13151C]">
      <div className="flex items-center justify-between gap-3 border-b border-[#222532] bg-[#161922] px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#2BF27A] text-xs font-extrabold text-[#08130C]">
            SQ
          </div>
          <div>
            <p className="text-sm font-bold text-white">Squad Group Chat</p>
            <p className="text-[11px] text-zinc-400">You, Rohan, Priya, Dev...</p>
          </div>
        </div>
        <span className="rounded-full bg-[#FACC15] px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#0E0F14]">
          Live Preview
        </span>
      </div>

      <div className="flex flex-1 flex-col justify-between space-y-5 p-5">
        <div className="max-w-[82%] rounded-2xl rounded-tl-sm border border-[#262936] bg-[#1B1E28] px-4 py-3 text-xs text-zinc-100">
          <p className="font-bold text-[#FACC15]">Rohan</p>
          <p className="mt-1 leading-relaxed text-zinc-200">
            professor just announced a surprise quiz tomorrow
          </p>
          <span className="mt-1.5 block text-right font-mono text-[10px] text-zinc-500">
            9:41 PM
          </span>
        </div>

        <div className="flex justify-end">
          <div className="flex flex-col items-end">
            <div className="sticker-checker flex h-48 w-48 items-center justify-center rounded-2xl border border-dashed border-[#2BF27A]/55 p-3">
              {imageUrl ? (
                <img
                  src={resolveStickerUrl(imageUrl)}
                  alt="Sticker preview"
                  className="h-full w-full object-contain drop-shadow-[0_8px_16px_rgba(0,0,0,0.6)]"
                />
              ) : (
                <p className="px-3 text-center text-xs font-medium text-zinc-500">
                  Your 512×512 WebP sticker will appear right here
                </p>
              )}
            </div>
            <p className="mt-2 flex items-center gap-1 font-mono text-[11px] font-semibold text-[#2BF27A]">
              <span>{caption || '512×512 WebP Ready'}</span>
              <Check className="h-3.5 w-3.5" />
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2.5 border-t border-[#222532] bg-[#141720] px-5 py-4">
        <button
          type="button"
          onClick={onSendWhatsApp}
          disabled={!imageUrl || sending}
          className="glow-mint flex flex-1 items-center justify-center gap-2 rounded-full bg-[#2BF27A] py-2.5 text-xs font-extrabold text-[#08130C] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none"
        >
          <Send className="h-3.5 w-3.5" />
          {sending ? 'Sending...' : 'Save to WA'}
        </button>

        <button
          type="button"
          onClick={onSavePack}
          disabled={!imageUrl}
          className={`flex items-center justify-center gap-1.5 rounded-full border px-4 py-2.5 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-45 ${
            saved
              ? 'border-[#2BF27A]/50 bg-[#2BF27A]/15 text-[#2BF27A]'
              : 'border-[#262936] bg-[#161820] text-zinc-200 hover:border-zinc-500'
          }`}
        >
          {saved ? <Check className="h-3.5 w-3.5" /> : <BookmarkPlus className="h-3.5 w-3.5" />}
          {saved ? 'Saved' : 'Save to Pack'}
        </button>
      </div>
    </div>
  );
}
