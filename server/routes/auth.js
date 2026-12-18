import express from 'express';
import bcrypt from 'bcryptjs';
import { rateLimit } from 'express-rate-limit';
import { requireAuth, signToken } from '../middleware/auth.js';
import {
  createPack,
  createUser,
  findUserByEmail,
  safeUser,
  updateUserWhatsApp,
} from '../services/store.js';

const router = express.Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please wait a few minutes and try again.' },
});

const guestLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many guest sessions created from this IP. Please try again shortly.' },
});

function sanitizePhone(raw) {
  return String(raw || '').replace(/[^\d]/g, '');
}

router.post('/register', authLimiter, async (req, res) => {
  try {
    const { username, email, password } = req.body || {};
    if (!username || !email || !password) {
      return res.status(400).json({ error: 'Username, email, and password are required' });
    }
    const cleanUsername = String(username).trim();
    const cleanEmail = String(email).toLowerCase().trim();
    const cleanPassword = String(password);

    if (cleanUsername.length < 2 || cleanUsername.length > 30) {
      return res.status(400).json({ error: 'Username must be between 2 and 30 characters' });
    }
    if (!EMAIL_RE.test(cleanEmail) || cleanEmail.length > 120) {
      return res.status(400).json({ error: 'Enter a valid email address' });
    }
    if (cleanPassword.length < 6 || cleanPassword.length > 128) {
      return res.status(400).json({ error: 'Password must be between 6 and 128 characters' });
    }

    const existing = await findUserByEmail(cleanEmail);
    if (existing) {
      return res.status(409).json({ error: 'An account with that email already exists' });
    }

    const passwordHash = await bcrypt.hash(cleanPassword, 10);
    const user = await createUser({
      username: cleanUsername,
      email: cleanEmail,
      passwordHash,
      isGuest: false,
    });

    await createPack(user._id, 'Favorites');

    const token = signToken(user._id);
    return res.status(201).json({ token, user: safeUser(user) });
  } catch (err) {
    console.error('Register error:', err);
    return res.status(500).json({ error: 'Failed to create account' });
  }
});

router.post('/login', authLimiter, async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const user = await findUserByEmail(email);
    if (!user || !user.passwordHash) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = signToken(user._id);
    return res.json({ token, user: safeUser(user) });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Login failed' });
  }
});

router.post('/guest', guestLimiter, async (req, res) => {
  try {
    const suffix = Math.floor(1000 + Math.random() * 9000);
    const chosenName = req.body?.username?.trim();
    const username =
      chosenName && chosenName.length >= 2 ? chosenName.slice(0, 24) : `StickerFan${suffix}`;

    const user = await createUser({
      username,
      isGuest: true,
    });

    await createPack(user._id, 'Favorites');

    const token = signToken(user._id);
    return res.status(201).json({ token, user: safeUser(user) });
  } catch (err) {
    console.error('Guest auth error:', err);
    return res.status(500).json({ error: 'Could not start guest session' });
  }
});

router.get('/me', requireAuth, (req, res) => {
  return res.json({ user: safeUser(req.user) });
});

router.put('/whatsapp', requireAuth, async (req, res) => {
  try {
    const cleaned = sanitizePhone(req.body?.whatsappNumber);
    if (cleaned.length < 10 || cleaned.length > 15) {
      return res.status(400).json({
        error: 'Enter a valid WhatsApp number with country code (e.g., 919876543210)',
      });
    }

    const updated = await updateUserWhatsApp(req.user._id, cleaned);
    return res.json({ user: safeUser(updated) });
  } catch (err) {
    console.error('Link WhatsApp error:', err);
    return res.status(500).json({ error: 'Could not save WhatsApp number' });
  }
});

export default router;
