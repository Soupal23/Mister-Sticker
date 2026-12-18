import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import cors from 'cors';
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
import { startIngestCron } from './jobs/ingestCron.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);

const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';
const PORT = process.env.PORT || 5000;

const io = new Server(server, {
  cors: {
    origin: CLIENT_URL,
    methods: ['GET', 'POST'],
  },
});

app.use(cors({ origin: CLIENT_URL, credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.use('/api/auth', authRoutes);
app.use('/api/stickers', stickerRoutes);
app.use('/api/packs', packRoutes);
app.use('/api/whatsapp', whatsappRoutes);
app.use('/api/battles', battleRoutes);

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'mister-sticker-server',
    dbState: mongoose.connection.readyState,
  });
});

registerBattleHandlers(io);

async function startServer() {
  const mongoUri = process.env.MONGODB_URI;
  if (mongoUri) {
    try {
      await mongoose.connect(mongoUri);
      console.log('Connected to MongoDB');
      await ensureStarterStickers();
    } catch (err) {
      console.warn('MongoDB connection failed (server will still boot):', err.message);
    }
  } else {
    console.warn('MONGODB_URI not set; running without DB connection');
  }

  startIngestCron();
  initBaileysBot().catch((err) => console.warn('Baileys init warning:', err.message));

  server.listen(PORT, () => {
    console.log(`Mister Sticker server listening on http://localhost:${PORT}`);
  });
}

startServer();
