import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import axios from 'axios';
import { findStickerById } from '../services/store.js';
import { requireAuth } from '../middleware/auth.js';
import { getBotStatus, sendStickerToWhatsApp } from '../services/baileysBot.js';
import { normalizeToWhatsAppWebp } from '../services/stickerProcessor.js';

const router = express.Router();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOADS_DIR = path.resolve(__dirname, '../uploads');

// Lightweight per-user rate limit (2 seconds between sends)
const lastSentAt = new Map();

async function loadStickerBuffer(imageUrl) {
  if (imageUrl.startsWith('/uploads/')) {
    const fileName = path.basename(imageUrl);
    return fs.readFile(path.join(UPLOADS_DIR, fileName));
  }
  const res = await axios.get(imageUrl, {
    responseType: 'arraybuffer',
    timeout: 15000,
  });
  return Buffer.from(res.data);
}

router.get('/status', requireAuth, (_req, res) => {
  const { status, hasQr } = getBotStatus();
  res.json({ status, hasQr });
});

router.post('/send-sticker', requireAuth, async (req, res) => {
  try {
    const { stickerId } = req.body;
    if (!stickerId) {
      return res.status(400).json({ error: 'stickerId is required' });
    }

    const phone = req.user.whatsappNumber;
    if (!phone) {
      return res.status(400).json({
        error: 'Please link your WhatsApp number first',
        needsPhoneLink: true,
      });
    }

    const userKey = String(req.user._id);
    const now = Date.now();
    const prev = lastSentAt.get(userKey) || 0;
    if (now - prev < 2000) {
      return res.status(429).json({ error: 'Hold on! Wait 2 seconds before sending another sticker.' });
    }
    lastSentAt.set(userKey, now);

    const sticker = await findStickerById(stickerId);
    if (!sticker) {
      return res.status(404).json({ error: 'Sticker not found' });
    }

    const rawBuffer = await loadStickerBuffer(sticker.imageUrl);
    const webpBuffer = await normalizeToWhatsAppWebp(rawBuffer);

    await sendStickerToWhatsApp(phone, webpBuffer);

    return res.json({
      ok: true,
      message: 'Sticker sent to your WhatsApp! Tap it and choose Add to Favorites.',
    });
  } catch (err) {
    console.error('WhatsApp send-sticker error:', err.message);
    return res.status(503).json({ error: err.message || 'Could not send sticker to WhatsApp' });
  }
});

export default router;
