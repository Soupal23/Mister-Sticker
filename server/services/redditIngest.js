import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { fileURLToPath } from 'url';
import axios from 'axios';
import { ingestNormalizedSticker, stickerExists } from './stickerProcessor.js';

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CUTOUT_SCRIPT = path.resolve(__dirname, '../../workers/cutout.py');

const DEFAULT_SUBREDDITS = ['memes', 'dankmemes', 'IndianDankMemes'];

async function getRedditAccessToken() {
  const clientId = process.env.REDDIT_CLIENT_ID;
  const clientSecret = process.env.REDDIT_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;

  const auth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  const res = await axios.post(
    'https://www.reddit.com/api/v1/access_token',
    'grant_type=client_credentials',
    {
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': process.env.REDDIT_USER_AGENT || 'MisterStickerBot/1.0',
      },
      timeout: 15000,
    }
  );
  return res.data?.access_token || null;
}

export async function runCutoutWorker(imageBuffer) {
  const tmpId = crypto.randomBytes(6).toString('hex');
  const inputPath = path.join(os.tmpdir(), `ms-in-${tmpId}.png`);
  const outputPath = path.join(os.tmpdir(), `ms-out-${tmpId}.png`);

  try {
    await fs.writeFile(inputPath, imageBuffer);
    const pythonCmd = process.env.PYTHON_BIN || 'python';
    await execFileAsync(pythonCmd, [CUTOUT_SCRIPT, inputPath, outputPath], {
      timeout: 60000,
    });
    return await fs.readFile(outputPath);
  } catch (err) {
    console.warn('Cutout worker fallback (using original buffer):', err.message);
    return imageBuffer;
  } finally {
    await fs.unlink(inputPath).catch(() => {});
    await fs.unlink(outputPath).catch(() => {});
  }
}

function isDirectImagePost(post) {
  if (!post || post.over_18 || post.spoiler || post.is_video || post.is_gallery) {
    return false;
  }
  const url = String(post.url || '');
  return (
    post.post_hint === 'image' ||
    /\.(jpg|jpeg|png|webp)(\?.*)?$/i.test(url) ||
    url.includes('i.redd.it/')
  );
}

async function fetchSubredditPosts(sub, limit, oauthToken, userAgent) {
  if (oauthToken) {
    const res = await axios.get(`https://oauth.reddit.com/r/${sub}/top`, {
      params: { t: 'day', limit },
      headers: {
        Authorization: `Bearer ${oauthToken}`,
        'User-Agent': userAgent,
      },
      timeout: 15000,
    });
    return (res.data?.data?.children || [])
      .map((c) => c.data)
      .filter(isDirectImagePost)
      .map((post) => ({
        id: post.id,
        title: post.title,
        url: post.url,
        ups: Number(post.ups || 100),
      }));
  }

  // Fallback when Reddit OAuth keys are not set: public meme-api.com proxy
  const res = await axios.get(`https://meme-api.com/gimme/${sub}/${limit}`, {
    timeout: 15000,
  });
  const memes = res.data?.memes || [];
  return memes
    .filter((m) => m && !m.nsfw && !m.spoiler && /\.(jpg|jpeg|png|webp)(\?.*)?$/i.test(m.url || ''))
    .map((m) => {
      const idMatch = String(m.postLink || '').match(/redd\.it\/([A-Za-z0-9]+)/i);
      const id = idMatch ? idMatch[1] : crypto.createHash('md5').update(m.url).digest('hex').slice(0, 10);
      return {
        id,
        title: m.title,
        url: m.url,
        ups: Number(m.ups || 100),
      };
    });
}

export async function runRedditMemeIngest({ subreddits = DEFAULT_SUBREDDITS, limit = 4 } = {}) {
  const token = await getRedditAccessToken().catch(() => null);
  const userAgent = process.env.REDDIT_USER_AGENT || 'MisterStickerBot/1.0';

  const summary = await Promise.all(
    subreddits.map(async (sub) => {
      let importedCount = 0;
      let skippedCount = 0;

      try {
        const posts = await fetchSubredditPosts(sub, limit, token, userAgent);

        for (const post of posts) {
          const externalId = `reddit_${post.id}`;
          if (await stickerExists('reddit', externalId)) {
            skippedCount++;
            continue;
          }

          try {
            const imgRes = await axios.get(post.url, {
              responseType: 'arraybuffer',
              timeout: 12000,
            });

            const cutBuffer = await runCutoutWorker(Buffer.from(imgRes.data));
            const titleWords = String(post.title || '')
              .split(/\s+/)
              .filter((w) => w.length > 3)
              .slice(0, 5);

            const { skipped } = await ingestNormalizedSticker({
              buffer: cutBuffer,
              source: 'reddit',
              externalId,
              title: String(post.title || `r/${sub} meme`).slice(0, 100),
              packTitle: `r/${sub}`,
              category: sub.toLowerCase().includes('indian') ? 'Desi Memes' : 'Memes',
              tags: ['reddit', sub.toLowerCase(), ...titleWords],
              trendingScore: post.ups,
            });

            if (skipped) skippedCount++;
            else importedCount++;
          } catch (err) {
            console.warn(`Failed Reddit post ${externalId}:`, err.message);
          }
        }

        return { subreddit: sub, importedCount, skippedCount };
      } catch (err) {
        return { subreddit: sub, error: err.message };
      }
    })
  );

  return { skipped: false, mode: token ? 'oauth' : 'meme-api', summary };
}
