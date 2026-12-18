import axios from 'axios';
import { ingestNormalizedSticker, stickerExists } from './stickerProcessor.js';

const DEFAULT_SEED_PACKS = [
  'PepeTheFrog',
  'CatMemes',
  'Simpsons',
  'Animals',
];

export function extractPackShortName(input) {
  const trimmed = String(input || '').trim();
  const match = trimmed.match(/t\.me\/addstickers\/([A-Za-z0-9_]+)/i);
  if (match) return match[1];
  return trimmed.replace(/[^A-Za-z0-9_]/g, '');
}

function sanitizeTelegramError(err, token) {
  const msg = String(err?.response?.data?.description || err?.message || 'Telegram request failed');
  return token ? msg.split(token).join('[REDACTED]') : msg;
}

export async function importTelegramPack(packInput, { limit = 20, creatorId = null } = {}) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    throw new Error('TELEGRAM_BOT_TOKEN is not configured on the server');
  }

  const packName = extractPackShortName(packInput);
  if (!packName) {
    throw new Error('Provide a valid Telegram sticker pack name or t.me/addstickers/... link');
  }

  let setRes;
  try {
    setRes = await axios.get(`https://api.telegram.org/bot${token}/getStickerSet`, {
      params: { name: packName },
      timeout: 15000,
    });
  } catch (err) {
    throw new Error(sanitizeTelegramError(err, token));
  }

  if (!setRes.data?.ok || !setRes.data?.result) {
    throw new Error(setRes.data?.description || `Sticker pack "${packName}" not found`);
  }

  const stickerSet = setRes.data.result;
  // Filter to static .webp stickers only for WhatsApp compatibility
  const staticStickers = (stickerSet.stickers || [])
    .filter((s) => !s.is_animated && !s.is_video)
    .slice(0, limit);

  const imported = [];
  let skipped = 0;

  for (let i = 0; i < staticStickers.length; i++) {
    const item = staticStickers[i];
    const externalId = `tg_${item.file_unique_id}`;

    if (await stickerExists('telegram', externalId)) {
      skipped++;
      continue;
    }

    try {
      const fileRes = await axios.get(`https://api.telegram.org/bot${token}/getFile`, {
        params: { file_id: item.file_id },
        timeout: 15000,
      });

      const filePath = fileRes.data?.result?.file_path;
      if (!filePath) continue;

      const dlRes = await axios.get(`https://api.telegram.org/file/bot${token}/${filePath}`, {
        responseType: 'arraybuffer',
        timeout: 20000,
      });

      const { sticker, skipped: wasSkipped } = await ingestNormalizedSticker({
        buffer: Buffer.from(dlRes.data),
        source: 'telegram',
        externalId,
        title: `${stickerSet.title} ${item.emoji || ''}`.trim(),
        packTitle: stickerSet.title,
        category: 'Reactions',
        tags: [packName, stickerSet.title, item.emoji, 'telegram'].filter(Boolean),
        trendingScore: Math.max(50, 200 - i * 5),
        creatorId,
      });

      if (wasSkipped) skipped++;
      else imported.push(sticker);
    } catch (err) {
      console.warn(`Failed Telegram sticker ${externalId}:`, sanitizeTelegramError(err, token));
    }
  }

  return {
    packTitle: stickerSet.title,
    packName,
    importedCount: imported.length,
    skippedCount: skipped,
    stickers: imported,
  };
}

export async function runTelegramSeedIngest() {
  if (!process.env.TELEGRAM_BOT_TOKEN) {
    return { skipped: true, reason: 'TELEGRAM_BOT_TOKEN not set' };
  }

  const results = await Promise.all(
    DEFAULT_SEED_PACKS.map(async (packName) => {
      try {
        const res = await importTelegramPack(packName, { limit: 4 });
        return { packName, imported: res.importedCount, skipped: res.skippedCount };
      } catch (err) {
        return { packName, error: err.message };
      }
    })
  );
  return { skipped: false, results };
}
