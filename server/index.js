import 'dotenv/config';
import dns from 'dns';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import mongoose from 'mongoose';
import { Server } from 'socket.io';
import authRoutes from './routes/auth.js';
import stickerRoutes from './routes/stickers.js';
import packRoutes from './routes/packs.js';
import whatsappRoutes from './routes/whatsapp.js';
import battleRoutes from './routes/battles.js';
import { registerBattleHandlers } from './sockets/battleHandler.js';
import { initBaileysBot } from './services/baileysBot.js';
import { ensureStarterStickers } from './services/seedStickers.js';
import { startIngestCron, runFullTrendingIngest } from './jobs/ingestCron.js';
import { isMongoConnected, queryTrendingStickers } from './services/store.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);

const ALLOWED_ORIGINS = String(process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);
const PORT = process.env.PORT || 5000;

const corsOrigin = (origin, callback) => {
  if (!origin || ALLOWED_ORIGINS.includes(origin)) {
    return callback(null, true);
  }
  return callback(new Error('Not allowed by CORS'));
};

const io = new Server(server, {
  cors: {
    origin: corsOrigin,
    methods: ['GET', 'POST'],
  },
});

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(cors({ origin: corsOrigin, credentials: true }));
app.use(express.json({ limit: '256kb' }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please slow down and try again shortly.' },
});

app.use('/api', apiLimiter);
app.use('/api/auth', authRoutes);
app.use('/api/stickers', stickerRoutes);
app.use('/api/packs', packRoutes);
app.use('/api/whatsapp', whatsappRoutes);
app.use('/api/battles', battleRoutes);

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'mister-sticker-server',
    storageMode: isMongoConnected() ? 'mongodb' : 'local-json',
    dbState: mongoose.connection.readyState,
  });
});

// JSON 404 handler for unknown API routes
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found' });
});

// Global error handler
app.use((err, _req, res, _next) => {
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON request body' });
  }
  if (err?.message === 'Not allowed by CORS') {
    return res.status(403).json({ error: 'Origin not allowed by CORS' });
  }
  console.error('Unhandled server error:', err?.message || err);
  return res.status(err?.status || 500).json({ error: 'Internal server error' });
});

registerBattleHandlers(io);

async function connectDatabase() {
  const mongoUri = process.env.MONGODB_URI?.trim();
  if (mongoUri) {
    try {
      // Fixes Windows/ISP DNS resolvers failing SRV lookups for mongodb+srv://
      dns.setServers(['8.8.8.8', '1.1.1.1']);
      await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 6000 });
      console.log('Connected to MongoDB');
      return;
    } catch (err) {
      console.warn('MongoDB unreachable, switching to local JSON store:', err.message);
    }
  } else {
    console.log('MONGODB_URI not set — using local JSON store (server/data/local-db.json)');
  }
}

async function startServer() {
  await connectDatabase();
  await ensureStarterStickers();

  startIngestCron();
  initBaileysBot().catch((err) => console.warn('Baileys init warning:', err.message));

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Mister Sticker server listening on http://localhost:${PORT}`);
  });

  // Auto-populate Telegram & Reddit stickers on first boot if none exist yet
  Promise.all([
    queryTrendingStickers({ source: 'telegram', limit: 1 }),
    queryTrendingStickers({ source: 'reddit', limit: 1 }),
  ])
    .then(([tg, rd]) => {
      if (tg.length === 0 || rd.length === 0) {
        console.log('Auto-syncing initial Telegram & Reddit trending stickers in background...');
        runFullTrendingIngest().catch((err) => console.warn('Initial auto-sync warning:', err.message));
      }
    })
    .catch(() => {});
}

startServer();
