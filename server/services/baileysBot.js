import path from 'path';
import { fileURLToPath } from 'url';
import makeWASocket, {
  DisconnectReason,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore,
  useMultiFileAuthState,
} from '@whiskeysockets/baileys';
import pino from 'pino';
import qrcode from 'qrcode-terminal';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const AUTH_DIR = path.resolve(__dirname, '../baileys_auth');

let sock = null;
let botStatus = 'disabled'; // disabled | connecting | qr | connected | disconnected
let latestQr = null;

export function getBotStatus() {
  return {
    status: botStatus,
    hasQr: Boolean(latestQr),
    qr: latestQr,
  };
}

export async function initBaileysBot() {
  if (process.env.ENABLE_BAILEYS !== 'true') {
    botStatus = 'disabled';
    console.log('Baileys bot disabled (set ENABLE_BAILEYS=true in server/.env to connect)');
    return;
  }

  botStatus = 'connecting';
  const logger = pino({ level: 'silent' });
  const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
  const { version } = await fetchLatestBaileysVersion();

  sock = makeWASocket({
    version,
    auth: {
      creds: state.creds,
      keys: makeCacheableSignalKeyStore(state.keys, logger),
    },
    logger,
    browser: ['Mister Sticker Bot', 'Chrome', '1.0.0'],
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      botStatus = 'qr';
      latestQr = qr;
      console.log('\nScan this QR code with your dedicated WhatsApp bot phone:');
      qrcode.generate(qr, { small: true });
    }

    if (connection === 'open') {
      botStatus = 'connected';
      latestQr = null;
      console.log('Baileys WhatsApp bot connected and ready to send stickers!');
    }

    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode;
      const shouldReconnect = code !== DisconnectReason.loggedOut;
      botStatus = 'disconnected';
      console.warn(`Baileys disconnected (code ${code}). Reconnecting: ${shouldReconnect}`);
      if (shouldReconnect) {
        setTimeout(() => {
          initBaileysBot().catch((err) => console.error('Baileys reconnect error:', err));
        }, 4000);
      }
    }
  });
}

export async function sendStickerToWhatsApp(phoneNumber, webpBuffer) {
  const digits = String(phoneNumber || '').replace(/[^\d]/g, '');
  if (digits.length < 10) {
    throw new Error('Invalid WhatsApp phone number');
  }

  if (botStatus !== 'connected' || !sock) {
    throw new Error(
      'WhatsApp bot is not connected yet. Set ENABLE_BAILEYS=true and scan the QR code in the server terminal.'
    );
  }

  let targetJid = `${digits}@s.whatsapp.net`;
  try {
    const results = await sock.onWhatsApp(digits);
    const match = Array.isArray(results) ? results[0] : null;
    if (match && !match.exists) {
      throw new Error(
        `Number +${digits} is not registered on WhatsApp. Make sure you included your country code (e.g., 91${digits.slice(-10)}).`
      );
    }
    if (match?.jid) {
      targetJid = match.jid;
    }
  } catch (err) {
    if (err.message?.includes('not registered on WhatsApp')) {
      throw err;
    }
    // If onWhatsApp lookup itself fails transiently, fall back to direct JID
    console.warn('onWhatsApp lookup warning:', err.message);
  }

  await sock.sendMessage(targetJid, { sticker: webpBuffer });
  return { delivered: true, jid: targetJid };
}
