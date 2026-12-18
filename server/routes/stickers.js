import express from 'express';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import {
  optionalAuth,
  requireAdminIfConfigured,
  requireAuth,
  requireNonGuest,
} from '../middleware/auth.js';
import { getCached, setCached, clearTrendingCache } from '../services/cache.js';
import { importTelegramPack } from '../services/telegramIngest.js';
import { runFullTrendingIngest } from '../jobs/ingestCron.js';
import { generateStickerImageBuffer } from '../services/geminiService.js';
import { ingestNormalizedSticker } from '../services/stickerProcessor.js';
import { queryTrendingStickers, toggleLikeSticker } from '../services/store.js';

const router = express.Router();

let ingestInProgress = false;

const generateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: (req) => (req.user?.isGuest ? 5 : 15),
  keyGenerator: (req) => (req.user?._id ? `u:${req.user._id}` : ipKeyGenerator(req.ip)),
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'AI generation rate limit reached. Please wait a few minutes and try again.' },
});

const telegramImportLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: (req) => (req.user?.isGuest ? 2 : 8),
  keyGenerator: (req) => (req.user?._id ? `u:${req.user._id}` : ipKeyGenerator(req.ip)),
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many Telegram imports. Please wait a few minutes before importing another pack.' },
});

const ingestLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 1,
  keyGenerator: () => 'global-ingest',
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Trending sync already ran recently. Please wait 5 minutes before syncing again.' },
});

router.get('/trending', optionalAuth, async (req, res) => {
  try {
    const source = req.query.source || 'all';
    const category = req.query.category || 'All';
    const q = String(req.query.q || '').trim();
    const limit = Math.min(Number(req.query.limit) || 48, 100);

    const cacheKey = `trending:${source}:${category}:${q.toLowerCase()}:${limit}`;
    const cached = getCached(cacheKey);
    if (cached) {
      return res.json({ stickers: cached, cached: true });
    }

    const stickers = await queryTrendingStickers({ source, category, q, limit });

    setCached(cacheKey, stickers, 600);
    return res.json({ stickers, cached: false });
  } catch (err) {
    console.error('Trending fetch error:', err);
    return res.status(500).json({ error: 'Could not load stickers' });
  }
});

router.post('/:id/like', requireAuth, async (req, res) => {
  try {
    const result = await toggleLikeSticker(req.params.id, req.user._id);
    if (!result) {
      return res.status(404).json({ error: 'Sticker not found' });
    }

    clearTrendingCache();
    return res.json(result);
  } catch (err) {
    console.error('Like sticker error:', err);
    return res.status(500).json({ error: 'Could not update like' });
  }
});

router.post('/import-telegram', requireAuth, telegramImportLimiter, async (req, res) => {
  try {
    const { packUrlOrName, limit } = req.body;
    if (!packUrlOrName) {
      return res.status(400).json({ error: 'Provide a Telegram pack link or short name' });
    }

    const result = await importTelegramPack(packUrlOrName, {
      limit: Math.min(Number(limit) || 15, 30),
      creatorId: req.user._id,
    });

    return res.status(201).json(result);
  } catch (err) {
    console.error('Telegram import error:', err.message);
    return res.status(400).json({ error: err.message || 'Telegram pack import failed' });
  }
});

router.post('/generate', requireAuth, generateLimiter, async (req, res) => {
  try {
    const prompt = String(req.body?.prompt || '').trim();
    const style = String(req.body?.style || 'Cartoon').trim().slice(0, 40);
    const topCaption = String(req.body?.topCaption || '').trim().slice(0, 80);
    const bottomCaption = String(req.body?.bottomCaption || '').trim().slice(0, 80);
    const category = String(req.body?.category || 'Memes').trim().slice(0, 40);

    if (prompt.length < 3 || prompt.length > 300) {
      return res.status(400).json({ error: 'Describe your sticker in 3 to 300 characters' });
    }

    const { buffer, usedFallback } = await generateStickerImageBuffer({
      prompt,
      style,
      topCaption,
      bottomCaption,
    });

    const { sticker } = await ingestNormalizedSticker({
      buffer,
      source: 'ai',
      title: prompt.slice(0, 60),
      prompt,
      packTitle: `${style} AI Studio`,
      category,
      tags: ['ai', style.toLowerCase(), ...prompt.split(/\s+/).slice(0, 5)],
      trendingScore: 150,
      creatorId: req.user._id,
    });

    return res.status(201).json({ sticker, usedFallback });
  } catch (err) {
    console.error('AI sticker generation error:', err);
    return res.status(500).json({ error: 'Failed to generate sticker' });
  }
});

router.post(
  '/ingest/run',
  requireAuth,
  requireNonGuest,
  requireAdminIfConfigured,
  ingestLimiter,
  async (_req, res) => {
    if (ingestInProgress) {
      return res.status(429).json({ error: 'A trending sync is already in progress' });
    }
    ingestInProgress = true;
    try {
      const summary = await runFullTrendingIngest();
      return res.json({ ok: true, summary });
    } catch (err) {
      console.error('Manual ingest error:', err);
      return res.status(500).json({ error: 'Ingestion run failed' });
    } finally {
      ingestInProgress = false;
    }
  }
);

export default router;
