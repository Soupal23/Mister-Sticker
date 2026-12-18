import express from 'express';
import Sticker from '../models/Sticker.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { getCached, setCached, clearTrendingCache } from '../services/cache.js';
import { importTelegramPack } from '../services/telegramIngest.js';
import { runFullTrendingIngest } from '../jobs/ingestCron.js';
import { generateStickerImageBuffer } from '../services/geminiService.js';
import { ingestNormalizedSticker } from '../services/stickerProcessor.js';

const router = express.Router();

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

    const filter = {};
    if (source !== 'all') filter.source = source;
    if (category !== 'All') filter.category = category;
    if (q) {
      filter.$or = [
        { title: { $regex: q, $options: 'i' } },
        { packTitle: { $regex: q, $options: 'i' } },
        { tags: { $regex: q, $options: 'i' } },
      ];
    }

    const stickers = await Sticker.find(filter)
      .sort({ trendingScore: -1, likesCount: -1, createdAt: -1 })
      .limit(limit)
      .lean();

    setCached(cacheKey, stickers, 600);
    return res.json({ stickers, cached: false });
  } catch (err) {
    console.error('Trending fetch error:', err);
    return res.status(500).json({ error: 'Could not load stickers' });
  }
});

router.post('/:id/like', requireAuth, async (req, res) => {
  try {
    const sticker = await Sticker.findById(req.params.id);
    if (!sticker) {
      return res.status(404).json({ error: 'Sticker not found' });
    }

    const userId = req.user._id;
    const alreadyLiked = sticker.likedBy.some((id) => String(id) === String(userId));

    if (alreadyLiked) {
      sticker.likedBy = sticker.likedBy.filter((id) => String(id) !== String(userId));
      sticker.likesCount = Math.max(0, sticker.likesCount - 1);
    } else {
      sticker.likedBy.push(userId);
      sticker.likesCount += 1;
      sticker.trendingScore += 2;
    }

    await sticker.save();
    clearTrendingCache();
    return res.json({ liked: !alreadyLiked, likesCount: sticker.likesCount });
  } catch (err) {
    console.error('Like sticker error:', err);
    return res.status(500).json({ error: 'Could not update like' });
  }
});

router.post('/import-telegram', requireAuth, async (req, res) => {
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

router.post('/generate', requireAuth, async (req, res) => {
  try {
    const prompt = String(req.body?.prompt || '').trim();
    const style = String(req.body?.style || 'Cartoon');
    const topCaption = String(req.body?.topCaption || '').trim();
    const bottomCaption = String(req.body?.bottomCaption || '').trim();
    const category = String(req.body?.category || 'Memes');

    if (prompt.length < 3) {
      return res.status(400).json({ error: 'Describe your sticker in at least 3 characters' });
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

router.post('/ingest/run', requireAuth, async (_req, res) => {
  try {
    const summary = await runFullTrendingIngest();
    return res.json({ ok: true, summary });
  } catch (err) {
    console.error('Manual ingest error:', err);
    return res.status(500).json({ error: 'Ingestion run failed' });
  }
});

export default router;
