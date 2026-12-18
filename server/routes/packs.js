import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  addStickerToPack,
  createPack,
  findStickerById,
  getUserPacks,
  removeStickerFromPack,
} from '../services/store.js';

const router = express.Router();

router.get('/', requireAuth, async (req, res) => {
  try {
    const packs = await getUserPacks(req.user._id);
    return res.json({ packs });
  } catch (err) {
    console.error('Get packs error:', err);
    return res.status(500).json({ error: 'Could not load packs' });
  }
});

router.post('/', requireAuth, async (req, res) => {
  try {
    const name = String(req.body?.name || '').trim();
    if (!name) {
      return res.status(400).json({ error: 'Pack name is required' });
    }
    const pack = await createPack(req.user._id, name.slice(0, 60));
    return res.status(201).json({ pack });
  } catch (err) {
    console.error('Create pack error:', err);
    return res.status(500).json({ error: 'Could not create pack' });
  }
});

router.post('/save-sticker', requireAuth, async (req, res) => {
  try {
    const { stickerId, packId } = req.body;
    if (!stickerId) {
      return res.status(400).json({ error: 'stickerId is required' });
    }

    const exists = await findStickerById(stickerId);
    if (!exists) {
      return res.status(404).json({ error: 'Sticker not found' });
    }

    const result = await addStickerToPack(req.user._id, stickerId, packId);
    return res.json(result);
  } catch (err) {
    console.error('Save sticker to pack error:', err);
    return res.status(500).json({ error: 'Could not save sticker to pack' });
  }
});

router.delete('/:packId/stickers/:stickerId', requireAuth, async (req, res) => {
  try {
    const pack = await removeStickerFromPack(
      req.user._id,
      req.params.packId,
      req.params.stickerId
    );
    if (!pack) {
      return res.status(404).json({ error: 'Pack not found' });
    }
    return res.json({ pack });
  } catch (err) {
    console.error('Remove sticker error:', err);
    return res.status(500).json({ error: 'Could not remove sticker from pack' });
  }
});

export default router;
