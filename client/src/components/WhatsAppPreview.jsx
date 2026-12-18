import { CheckCheck } from 'lucide-react';
import { resolveStickerUrl } from '../lib/api';

export default function WhatsAppPreview({ imageUrl, caption }) {
  return (
    <div className="overflow-hidden rounded-3xl border border-zinc-800 bg-[#0b141a] shadow-2xl">
      <div className="flex items-center gap-3 border-b border-zinc-800/80 bg-[#202c33] px-4 py-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500/20 text-sm font-bold text-emerald-300">
          SQ
        </div>
        <div>
          <p className="text-sm font-semibold text-white">Squad Group Chat 🔥</p>
          <p className="text-[11px] text-zinc-400">You, Rohan, Priya, Dev...</p>
        </div>
      </div>

      <div className="space-y-3 p-4">
        <div className="max-w-[78%] rounded-2xl rounded-tl-sm bg-[#202c33] px-3.5 py-2 text-xs text-zinc-100">
          <p className="font-semibold text-amber-300">Rohan</p>
          <p className="mt-0.5">professor just announced a surprise quiz tomorrow 😭</p>
          <span className="mt-1 block text-right text-[10px] text-zinc-400">9:41 PM</span>
        </div>

        <div className="flex justify-end">
          <div className="flex flex-col items-end">
            {imageUrl ? (
              <div className="relative p-1">
                <img
                  src={resolveStickerUrl(imageUrl)}
                  alt="Sticker preview"
                  className="h-44 w-44 object-contain drop-shadow-lg"
                />
                <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-zinc-900/85 px-2 py-0.5 text-[10px] text-zinc-300">
                  9:42 PM <CheckCheck className="h-3 w-3 text-sky-400" />
                </span>
              </div>
            ) : (
              <div className="flex h-44 w-44 flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-700 bg-zinc-900/50 p-4 text-center text-xs text-zinc-500">
                Your 512×512 WebP sticker will appear right here
              </div>
            )}
            {caption && (
              <p className="mt-1 text-[11px] text-zinc-500">{caption}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
