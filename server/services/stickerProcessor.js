import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import sharp from 'sharp';
import { v2 as cloudinary } from 'cloudinary';
import { createSticker, findStickerByExternalId } from './store.js';
import { clearTrendingCache } from './cache.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOADS_DIR = path.resolve(__dirname, '../uploads');

const MAX_WEBP_BYTES = 100 * 1024; // WhatsApp static sticker limit: 100 KB

const hasCloudinary = Boolean(
  process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET
);

if (hasCloudinary) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
}

/**
 * Resize any image buffer to an exact 512x512 transparent WebP <= 100 KB.
 */
export async function normalizeToWhatsAppWebp(inputBuffer) {
  const qualities = [82, 68, 54, 40, 28];
  let webpBuffer = null;

  for (const quality of qualities) {
    webpBuffer = await sharp(inputBuffer)
      .resize(512, 512, {
        fit: 'contain',
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      })
      .webp({ quality, effort: 5 })
      .toBuffer();

    if (webpBuffer.length <= MAX_WEBP_BYTES) {
      return webpBuffer;
    }
  }

  // Last-resort slightly tighter inner fit if still over 100 KB
  const shrunk = await sharp(inputBuffer)
    .resize(440, 440, { fit: 'inside' })
    .extend({
      top: 36,
      bottom: 36,
      left: 36,
      right: 36,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .resize(512, 512, {
      fit: 'contain',
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .webp({ quality: 25, effort: 6 })
    .toBuffer();

  return shrunk;
}

export async function uploadStickerBuffer(webpBuffer, prefix = 'sticker') {
  const uniqueName = `${prefix}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;

  if (hasCloudinary) {
    try {
      const result = await new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          {
            folder: 'mister-sticker',
            public_id: uniqueName,
            format: 'webp',
            resource_type: 'image',
          },
          (err, res) => (err ? reject(err) : resolve(res))
        );
        stream.end(webpBuffer);
      });
      return result.secure_url;
    } catch (err) {
      console.warn('Cloudinary upload failed, falling back to local /uploads:', err.message || err);
    }
  }

  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  const fileName = `${uniqueName}.webp`;
  await fs.writeFile(path.join(UPLOADS_DIR, fileName), webpBuffer);
  return `/uploads/${fileName}`;
}

export async function stickerExists(source, externalId) {
  if (!externalId) return false;
  const found = await findStickerByExternalId(source, externalId);
  return Boolean(found);
}

/**
 * Shared Stage 2 Normalization Funnel:
 * Deduplicate -> Sharp 512x512 WebP <=100KB -> Upload -> DB -> Invalidate Cache
 */
export async function ingestNormalizedSticker({
  buffer,
  source,
  externalId,
  title,
  packTitle = '',
  category = 'Memes',
  tags = [],
  trendingScore = 0,
  prompt = '',
  creatorId = null,
}) {
  if (externalId) {
    const existing = await findStickerByExternalId(source, externalId);
    if (existing) return { sticker: existing, skipped: true };
  }

  const webpBuffer = await normalizeToWhatsAppWebp(buffer);
  const imageUrl = await uploadStickerBuffer(webpBuffer, source);

  const sticker = await createSticker({
    creatorId,
    title: title || 'Untitled Sticker',
    prompt,
    imageUrl,
    source,
    externalId: externalId || undefined,
    packTitle,
    category,
    tags: [...new Set(tags.filter(Boolean).map((t) => String(t).toLowerCase().trim()))],
    trendingScore,
  });

  clearTrendingCache();
  return { sticker, skipped: false, webpBuffer };
}
