import express from 'express';
import Pack from '../models/Pack.js';
import Sticker from '../models/Sticker.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

router.get('/', requireAuth, async (req, res) => {
  try {
    let packs = await Pack.find({ userId: req.user._id })
      .populate('stickerIds')
      .sort({ createdAt: 1 });

    if (packs.length === 0) {
      const created = await Pack.create({
        userId: req.user._id,
        name: 'Favorites',
        stickerIds: [],
      });
      packs = [created];
    }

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
    const pack = await Pack.create({
      userId: req.user._id,
      name: name.slice(0, 60),
      stickerIds: [],
    });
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

    const exists = await Sticker.exists({ _id: stickerId });
    if (!exists) {
      return res.status(404).json({ error: 'Sticker not found' });
    }

    let pack = packId
      ? await Pack.findOne({ _id: packId, userId: req.user._id })
      : await Pack.findOne({ userId: req.user._id }).sort({ createdAt: 1 });

    if (!pack) {
      pack = await Pack.create({ userId: req.user._id, name: 'Favorites', stickerIds: [] });
    }

    const alreadyInPack = pack.stickerIds.some((id) => String(id) === String(stickerId));
    if (!alreadyInPack) {
      pack.stickerIds.push(stickerId);
      await pack.save();
    }

    await pack.populate('stickerIds');
    return res.json({ pack, added: !alreadyInPack });
  } catch (err) {
    console.error('Save sticker to pack error:', err);
    return res.status(500).json({ error: 'Could not save sticker to pack' });
  }
});

router.delete('/:packId/stickers/:stickerId', requireAuth, async (req, res) => {
  try {
    const pack = await Pack.findOne({ _id: req.params.packId, userId: req.user._id });
    if (!pack) {
      return res.status(404).json({ error: 'Pack not found' });
    }

    pack.stickerIds = pack.stickerIds.filter(
      (id) => String(id) !== String(req.params.stickerId)
    );
    await pack.save();
    await pack.populate('stickerIds');
    return res.json({ pack });
  } catch (err) {
    console.error('Remove sticker error:', err);
    return res.status(500).json({ error: 'Could not remove sticker from pack' });
  }
});

export default router;
