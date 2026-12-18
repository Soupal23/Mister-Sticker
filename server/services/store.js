import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Sticker from '../models/Sticker.js';
import Pack from '../models/Pack.js';
import Battle from '../models/Battle.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_FILE = path.resolve(__dirname, '../data/local-db.json');

let mem = { users: [], stickers: [], packs: [], battles: [] };
let loaded = false;
let writeChain = Promise.resolve();

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function isMongoConnected() {
  return mongoose.connection.readyState === 1;
}

function newId() {
  return crypto.randomBytes(12).toString('hex');
}

async function ensureLocalLoaded() {
  if (loaded) return;
  try {
    const raw = await fs.readFile(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    mem = {
      users: parsed.users || [],
      stickers: parsed.stickers || [],
      packs: parsed.packs || [],
      battles: parsed.battles || [],
    };
  } catch {
    mem = { users: [], stickers: [], packs: [], battles: [] };
  }
  loaded = true;
}

async function flushLocal() {
  const payload = JSON.stringify(mem, null, 2);
  writeChain = writeChain.then(async () => {
    await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
    const tmpFile = `${DATA_FILE}.tmp`;
    await fs.writeFile(tmpFile, payload, 'utf8');
    await fs.rename(tmpFile, DATA_FILE);
  });
  return writeChain;
}

export function safeUser(u) {
  if (!u) return null;
  return {
    id: String(u._id || u.id),
    username: u.username,
    email: u.email || null,
    avatarUrl: u.avatarUrl || '',
    whatsappNumber: u.whatsappNumber || '',
    isGuest: Boolean(u.isGuest),
    battleWins: u.battleWins || 0,
    battlesPlayed: u.battlesPlayed || 0,
    xp: u.xp || 0,
  };
}

// ---- USERS ----
export async function findUserById(id) {
  if (isMongoConnected()) return User.findById(id).lean();
  await ensureLocalLoaded();
  return mem.users.find((u) => String(u._id) === String(id)) || null;
}

export async function findUserByEmail(email) {
  const norm = String(email || '').toLowerCase().trim();
  if (isMongoConnected()) return User.findOne({ email: norm }).lean();
  await ensureLocalLoaded();
  return mem.users.find((u) => u.email === norm) || null;
}

export async function createUser(data) {
  if (isMongoConnected()) {
    const doc = await User.create(data);
    return doc.toObject();
  }
  await ensureLocalLoaded();
  const doc = {
    _id: newId(),
    username: data.username,
    email: data.email || undefined,
    passwordHash: data.passwordHash || undefined,
    avatarUrl: data.avatarUrl || '',
    whatsappNumber: data.whatsappNumber || '',
    isGuest: Boolean(data.isGuest),
    battleWins: 0,
    battlesPlayed: 0,
    xp: 0,
    createdAt: new Date().toISOString(),
  };
  mem.users.push(doc);
  await flushLocal();
  return doc;
}

export async function updateUserWhatsApp(userId, whatsappNumber) {
  if (isMongoConnected()) {
    return User.findByIdAndUpdate(userId, { whatsappNumber }, { returnDocument: 'after' }).lean();
  }
  await ensureLocalLoaded();
  const user = mem.users.find((u) => String(u._id) === String(userId));
  if (!user) return null;
  user.whatsappNumber = whatsappNumber;
  await flushLocal();
  return user;
}

export async function incrementUserStats(userId, { wins = 0, played = 1, xp = 0 }) {
  if (isMongoConnected()) {
    await User.findByIdAndUpdate(userId, {
      $inc: { battleWins: wins, battlesPlayed: played, xp },
    });
    return;
  }
  await ensureLocalLoaded();
  const user = mem.users.find((u) => String(u._id) === String(userId));
  if (user) {
    user.battleWins = (user.battleWins || 0) + wins;
    user.battlesPlayed = (user.battlesPlayed || 0) + played;
    user.xp = (user.xp || 0) + xp;
    await flushLocal();
  }
}

export async function getLeaderboard(limit = 15) {
  if (isMongoConnected()) {
    return User.find({ battlesPlayed: { $gt: 0 } })
      .sort({ battleWins: -1, xp: -1 })
      .limit(limit)
      .select('username battleWins battlesPlayed xp')
      .lean();
  }
  await ensureLocalLoaded();
  return mem.users
    .filter((u) => (u.battlesPlayed || 0) > 0)
    .sort((a, b) => (b.battleWins - a.battleWins) || (b.xp - a.xp))
    .slice(0, limit)
    .map((u) => ({
      _id: u._id,
      username: u.username,
      battleWins: u.battleWins || 0,
      battlesPlayed: u.battlesPlayed || 0,
      xp: u.xp || 0,
    }));
}

// ---- STICKERS ----
export async function countStickers() {
  if (isMongoConnected()) return Sticker.countDocuments();
  await ensureLocalLoaded();
  return mem.stickers.length;
}

export async function findStickerByExternalId(source, externalId) {
  if (!externalId) return null;
  if (isMongoConnected()) return Sticker.findOne({ source, externalId }).lean();
  await ensureLocalLoaded();
  return mem.stickers.find((s) => s.source === source && s.externalId === externalId) || null;
}

export async function findStickerById(id) {
  if (isMongoConnected()) return Sticker.findById(id).lean();
  await ensureLocalLoaded();
  return mem.stickers.find((s) => String(s._id) === String(id)) || null;
}

export async function createSticker(data) {
  if (isMongoConnected()) {
    const doc = await Sticker.create(data);
    return doc.toObject();
  }
  await ensureLocalLoaded();
  const doc = {
    _id: newId(),
    creatorId: data.creatorId || null,
    title: data.title,
    prompt: data.prompt || '',
    imageUrl: data.imageUrl,
    source: data.source || 'community',
    externalId: data.externalId || undefined,
    packTitle: data.packTitle || '',
    category: data.category || 'Memes',
    tags: data.tags || [],
    trendingScore: data.trendingScore || 0,
    likesCount: 0,
    likedBy: [],
    createdAt: new Date().toISOString(),
  };
  mem.stickers.push(doc);
  await flushLocal();
  return doc;
}

export async function queryTrendingStickers({ source = 'all', category = 'All', q = '', limit = 48 } = {}) {
  if (isMongoConnected()) {
    const filter = {};
    if (source !== 'all') filter.source = source;
    if (category !== 'All') filter.category = category;
    if (q) {
      const safeQ = escapeRegex(q);
      filter.$or = [
        { title: { $regex: safeQ, $options: 'i' } },
        { packTitle: { $regex: safeQ, $options: 'i' } },
        { tags: { $regex: safeQ, $options: 'i' } },
      ];
    }
    return Sticker.find(filter)
      .sort({ trendingScore: -1, likesCount: -1, createdAt: -1 })
      .limit(limit)
      .lean();
  }

  await ensureLocalLoaded();
  const qLower = q.toLowerCase();
  return mem.stickers
    .filter((s) => (source === 'all' ? true : s.source === source))
    .filter((s) => (category === 'All' ? true : s.category === category))
    .filter((s) => {
      if (!qLower) return true;
      return (
        (s.title || '').toLowerCase().includes(qLower) ||
        (s.packTitle || '').toLowerCase().includes(qLower) ||
        (s.tags || []).some((t) => String(t).toLowerCase().includes(qLower))
      );
    })
    .sort((a, b) => (b.trendingScore - a.trendingScore) || (b.likesCount - a.likesCount))
    .slice(0, limit);
}

export async function toggleLikeSticker(stickerId, userId) {
  if (isMongoConnected()) {
    const sticker = await Sticker.findById(stickerId);
    if (!sticker) return null;
    const already = sticker.likedBy.some((id) => String(id) === String(userId));
    if (already) {
      sticker.likedBy = sticker.likedBy.filter((id) => String(id) !== String(userId));
      sticker.likesCount = Math.max(0, sticker.likesCount - 1);
    } else {
      sticker.likedBy.push(userId);
      sticker.likesCount += 1;
      sticker.trendingScore += 2;
    }
    await sticker.save();
    return { liked: !already, likesCount: sticker.likesCount };
  }

  await ensureLocalLoaded();
  const sticker = mem.stickers.find((s) => String(s._id) === String(stickerId));
  if (!sticker) return null;
  sticker.likedBy = sticker.likedBy || [];
  const already = sticker.likedBy.some((id) => String(id) === String(userId));
  if (already) {
    sticker.likedBy = sticker.likedBy.filter((id) => String(id) !== String(userId));
    sticker.likesCount = Math.max(0, (sticker.likesCount || 0) - 1);
  } else {
    sticker.likedBy.push(String(userId));
    sticker.likesCount = (sticker.likesCount || 0) + 1;
    sticker.trendingScore = (sticker.trendingScore || 0) + 2;
  }
  await flushLocal();
  return { liked: !already, likesCount: sticker.likesCount };
}

// ---- PACKS ----
function populateLocalPack(pack) {
  return {
    ...pack,
    stickerIds: (pack.stickerIds || [])
      .map((sid) => mem.stickers.find((s) => String(s._id) === String(sid)))
      .filter(Boolean),
  };
}

export async function getUserPacks(userId) {
  if (isMongoConnected()) {
    let packs = await Pack.find({ userId }).populate('stickerIds').sort({ createdAt: 1 }).lean();
    if (!packs.length) {
      const created = await Pack.create({ userId, name: 'Favorites', stickerIds: [] });
      packs = [created.toObject()];
    }
    return packs;
  }

  await ensureLocalLoaded();
  let packs = mem.packs.filter((p) => String(p.userId) === String(userId));
  if (!packs.length) {
    const created = {
      _id: newId(),
      userId: String(userId),
      name: 'Favorites',
      stickerIds: [],
      isPublic: true,
      createdAt: new Date().toISOString(),
    };
    mem.packs.push(created);
    await flushLocal();
    packs = [created];
  }
  return packs.map(populateLocalPack);
}

export async function createPack(userId, name) {
  if (isMongoConnected()) {
    const doc = await Pack.create({ userId, name, stickerIds: [] });
    return doc.toObject();
  }
  await ensureLocalLoaded();
  const doc = {
    _id: newId(),
    userId: String(userId),
    name,
    stickerIds: [],
    isPublic: true,
    createdAt: new Date().toISOString(),
  };
  mem.packs.push(doc);
  await flushLocal();
  return doc;
}

export async function addStickerToPack(userId, stickerId, packId) {
  if (isMongoConnected()) {
    let pack = packId
      ? await Pack.findOne({ _id: packId, userId })
      : await Pack.findOne({ userId }).sort({ createdAt: 1 });
    if (!pack) pack = await Pack.create({ userId, name: 'Favorites', stickerIds: [] });
    const exists = pack.stickerIds.some((id) => String(id) === String(stickerId));
    if (!exists) {
      pack.stickerIds.push(stickerId);
      await pack.save();
    }
    await pack.populate('stickerIds');
    return { pack: pack.toObject(), added: !exists };
  }

  await ensureLocalLoaded();
  let pack = packId
    ? mem.packs.find((p) => String(p._id) === String(packId) && String(p.userId) === String(userId))
    : mem.packs.find((p) => String(p.userId) === String(userId));
  if (!pack) {
    pack = {
      _id: newId(),
      userId: String(userId),
      name: 'Favorites',
      stickerIds: [],
      isPublic: true,
      createdAt: new Date().toISOString(),
    };
    mem.packs.push(pack);
  }
  const exists = pack.stickerIds.some((id) => String(id) === String(stickerId));
  if (!exists) {
    pack.stickerIds.push(String(stickerId));
    await flushLocal();
  }
  return { pack: populateLocalPack(pack), added: !exists };
}

export async function removeStickerFromPack(userId, packId, stickerId) {
  if (isMongoConnected()) {
    const pack = await Pack.findOne({ _id: packId, userId });
    if (!pack) return null;
    pack.stickerIds = pack.stickerIds.filter((id) => String(id) !== String(stickerId));
    await pack.save();
    await pack.populate('stickerIds');
    return pack.toObject();
  }

  await ensureLocalLoaded();
  const pack = mem.packs.find(
    (p) => String(p._id) === String(packId) && String(p.userId) === String(userId)
  );
  if (!pack) return null;
  pack.stickerIds = pack.stickerIds.filter((id) => String(id) !== String(stickerId));
  await flushLocal();
  return populateLocalPack(pack);
}

// ---- BATTLES ----
export async function createBattleRecord(data) {
  if (isMongoConnected()) {
    const doc = await Battle.create(data);
    return doc.toObject();
  }
  await ensureLocalLoaded();
  const doc = { _id: newId(), ...data, createdAt: new Date().toISOString() };
  mem.battles.push(doc);
  await flushLocal();
  return doc;
}

export async function updateBattleByCode(roomCode, updates) {
  if (isMongoConnected()) {
    return Battle.findOneAndUpdate({ roomCode }, updates, { returnDocument: 'after' }).lean();
  }
  await ensureLocalLoaded();
  const b = mem.battles.find((x) => x.roomCode === roomCode);
  if (!b) return null;
  Object.assign(b, updates);
  await flushLocal();
  return b;
}

export async function getRecentBattles(limit = 10) {
  if (isMongoConnected()) {
    return Battle.find({ status: 'finished' })
      .sort({ createdAt: -1 })
      .limit(limit)
      .select('roomCode player1Name player2Name mode winnerSlot aiVerdict.finalVerdict createdAt')
      .lean();
  }
  await ensureLocalLoaded();
  return mem.battles
    .filter((b) => b.status === 'finished')
    .slice(-limit)
    .reverse();
}
