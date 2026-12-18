import express from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import Pack from '../models/Pack.js';
import { requireAuth, signToken } from '../middleware/auth.js';

const router = express.Router();

function sanitizePhone(raw) {
  return String(raw || '').replace(/[^\d]/g, '');
}

router.post('/register', async (req, res) => {
  try {
    const { username, email, password } = req.body;
    if (!username || !email || !password) {
      return res.status(400).json({ error: 'Username, email, and password are required' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ error: 'An account with that email already exists' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      username: username.trim(),
      email: email.toLowerCase().trim(),
      passwordHash,
      isGuest: false,
    });

    await Pack.create({ userId: user._id, name: 'Favorites', stickerIds: [] });

    const token = signToken(user._id);
    return res.status(201).json({ token, user: user.toSafeJSON() });
  } catch (err) {
    console.error('Register error:', err);
    return res.status(500).json({ error: 'Failed to create account' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user || !user.passwordHash) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = signToken(user._id);
    return res.json({ token, user: user.toSafeJSON() });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Login failed' });
  }
});

router.post('/guest', async (req, res) => {
  try {
    const suffix = Math.floor(1000 + Math.random() * 9000);
    const chosenName = req.body?.username?.trim();
    const username = chosenName && chosenName.length >= 2 ? chosenName.slice(0, 24) : `StickerFan${suffix}`;

    const user = await User.create({
      username,
      isGuest: true,
    });

    await Pack.create({ userId: user._id, name: 'Favorites', stickerIds: [] });

    const token = signToken(user._id);
    return res.status(201).json({ token, user: user.toSafeJSON() });
  } catch (err) {
    console.error('Guest auth error:', err);
    return res.status(500).json({ error: 'Could not start guest session' });
  }
});

router.get('/me', requireAuth, (req, res) => {
  return res.json({ user: req.user.toSafeJSON() });
});

router.put('/whatsapp', requireAuth, async (req, res) => {
  try {
    const cleaned = sanitizePhone(req.body?.whatsappNumber);
    if (cleaned.length < 10 || cleaned.length > 15) {
      return res.status(400).json({
        error: 'Enter a valid WhatsApp number with country code (e.g., 919876543210)',
      });
    }

    req.user.whatsappNumber = cleaned;
    await req.user.save();
    return res.json({ user: req.user.toSafeJSON() });
  } catch (err) {
    console.error('Link WhatsApp error:', err);
    return res.status(500).json({ error: 'Could not save WhatsApp number' });
  }
});

export default router;
