import jwt from 'jsonwebtoken';
import { findUserById } from '../services/store.js';

const JWT_SECRET = process.env.JWT_SECRET?.trim();
if (!JWT_SECRET || JWT_SECRET.length < 32) {
  throw new Error(
    'FATAL: JWT_SECRET environment variable must be set and at least 32 characters long.'
  );
}

const ADMIN_EMAILS = new Set(
  String(process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
);

export function signToken(userId) {
  return jwt.sign({ userId: String(userId) }, JWT_SECRET, { expiresIn: '14d' });
}

export function verifyToken(token) {
  return jwt.verify(token, JWT_SECRET);
}

export function isAdminUser(user) {
  if (!user || user.isGuest || !user.email) return false;
  if (ADMIN_EMAILS.size === 0) return false;
  return ADMIN_EMAILS.has(String(user.email).toLowerCase());
}

export async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const decoded = verifyToken(token);
    const user = await findUserById(decoded.userId);
    if (!user) {
      return res.status(401).json({ error: 'User not found' });
    }

    req.user = user;
    next();
  } catch (_err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

export function requireNonGuest(req, res, next) {
  if (!req.user || req.user.isGuest) {
    return res.status(403).json({
      error: 'Please sign in with a registered account to use this feature.',
    });
  }
  next();
}

export function requireAdminIfConfigured(req, res, next) {
  if (ADMIN_EMAILS.size > 0 && !isAdminUser(req.user)) {
    return res.status(403).json({ error: 'Admin privileges required' });
  }
  next();
}

export async function optionalAuth(req, _res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (token) {
      const decoded = verifyToken(token);
      const user = await findUserById(decoded.userId);
      if (user) req.user = user;
    }
  } catch (_err) {
    // ignore invalid optional token
  }
  next();
}
