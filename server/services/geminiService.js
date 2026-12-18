import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import axios from 'axios';
import sharp from 'sharp';
import { GoogleGenAI } from '@google/genai';
import { runCutoutWorker } from './redditIngest.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOADS_DIR = path.resolve(__dirname, '../uploads');

const STYLE_PROMPTS = {
  Cartoon: 'bold 2D cartoon illustration, thick black ink lines, vibrant flat shading',
  '3D Clay': 'cute 3D claymation figurine render, soft studio lighting, smooth matte texture',
  Anime: 'expressive anime reaction sticker, crisp cel shading, dramatic manga emotion',
  'Classic Meme': 'hilarious internet reaction meme illustration, exaggerated facial expression',
  'Pixel Art': 'crisp 16-bit retro pixel art sprite, clean edges, vivid colors',
};

function getClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey });
}

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildFallbackStickerSvg(prompt, style) {
  const clean = escapeXml(prompt).slice(0, 42);
  const palette = {
    Cartoon: ['#312e81', '#a5b4fc'],
    '3D Clay': ['#7c2d12', '#fdba74'],
    Anime: ['#701a75', '#f0abfc'],
    'Classic Meme': ['#14532d', '#86efac'],
    'Pixel Art': ['#1e3a8a', '#93c5fd'],
  }[style] || ['#18181b', '#34d399'];

  return Buffer.from(`
    <svg width="512" height="512" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
      <rect x="20" y="20" width="472" height="472" rx="76" fill="#ffffff"/>
      <rect x="36" y="36" width="440" height="440" rx="64" fill="${palette[0]}"/>
      <text x="256" y="220" text-anchor="middle" font-size="120">✨</text>
      <text x="256" y="325" text-anchor="middle" font-family="Arial Black, sans-serif" font-size="24" font-weight="900" fill="${palette[1]}">${escapeXml(style.toUpperCase())}</text>
      <text x="256" y="385" text-anchor="middle" font-family="Arial, sans-serif" font-size="22" font-weight="700" fill="#ffffff">${clean}</text>
    </svg>
  `);
}

async function applyMemeCaptions(imageBuffer, topCaption, bottomCaption) {
  const top = String(topCaption || '').trim().toUpperCase().slice(0, 28);
  const bottom = String(bottomCaption || '').trim().toUpperCase().slice(0, 28);
  if (!top && !bottom) return imageBuffer;

  const base = await sharp(imageBuffer)
    .resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();

  const overlaySvg = Buffer.from(`
    <svg width="512" height="512" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
      ${
        top
          ? `<text x="256" y="62" text-anchor="middle" font-family="Impact, Arial Black, sans-serif" font-size="42" font-weight="900" fill="#ffffff" stroke="#000000" stroke-width="8" paint-order="stroke">${escapeXml(top)}</text>`
          : ''
      }
      ${
        bottom
          ? `<text x="256" y="478" text-anchor="middle" font-family="Impact, Arial Black, sans-serif" font-size="42" font-weight="900" fill="#ffffff" stroke="#000000" stroke-width="8" paint-order="stroke">${escapeXml(bottom)}</text>`
          : ''
      }
    </svg>
  `);

  return sharp(base)
    .composite([{ input: overlaySvg, top: 0, left: 0 }])
    .png()
    .toBuffer();
}

export async function generateStickerImageBuffer({
  prompt,
  style = 'Cartoon',
  topCaption = '',
  bottomCaption = '',
}) {
  const ai = getClient();
  const styleDesc = STYLE_PROMPTS[style] || STYLE_PROMPTS.Cartoon;
  const enhancedPrompt = [
    `Create a single die-cut WhatsApp sticker of: ${prompt}.`,
    `Style: ${styleDesc}.`,
    'Centered subject, thick clean white die-cut sticker border, expressive, isolated on a plain solid white background, no watermarks, no extra text.',
  ].join(' ');

  let rawBuffer = null;
  let usedFallback = false;

  if (ai) {
    try {
      const response = await ai.models.generateContent({
        model: process.env.GEMINI_IMAGE_MODEL || 'gemini-2.5-flash-image',
        contents: enhancedPrompt,
        config: {
          responseModalities: ['IMAGE'],
        },
      });

      const parts = response?.candidates?.[0]?.content?.parts || [];
      const imagePart = parts.find((p) => p.inlineData?.data);
      if (imagePart?.inlineData?.data) {
        const generated = Buffer.from(imagePart.inlineData.data, 'base64');
        rawBuffer = await runCutoutWorker(generated);
      }
    } catch (err) {
      console.warn('Gemini image generation failed, using fallback:', err.message);
    }
  }

  if (!rawBuffer) {
    usedFallback = true;
    rawBuffer = buildFallbackStickerSvg(prompt, style);
  }

  const finalBuffer = await applyMemeCaptions(rawBuffer, topCaption, bottomCaption);
  return { buffer: finalBuffer, usedFallback };
}

async function fetchImageAsBase64(imageUrl) {
  let buf;
  if (imageUrl.startsWith('/uploads/')) {
    buf = await fs.readFile(path.join(UPLOADS_DIR, path.basename(imageUrl)));
  } else {
    const res = await axios.get(imageUrl, { responseType: 'arraybuffer', timeout: 15000 });
    buf = Buffer.from(res.data);
  }
  const pngBuf = await sharp(buf).resize(384, 384, { fit: 'inside' }).png().toBuffer();
  return {
    mimeType: 'image/png',
    data: pngBuf.toString('base64'),
  };
}

function buildFallbackVerdict(player1Name, player2Name, rounds) {
  let p1Total = 0;
  let p2Total = 0;
  const roundResults = rounds.map((r) => {
    const p1Score = 7 + Math.floor(Math.random() * 4);
    const p2Score = 7 + Math.floor(Math.random() * 4);
    p1Total += p1Score;
    p2Total += p2Score;
    const roundWinner = p1Score === p2Score ? 'draw' : p1Score > p2Score ? 'player1' : 'player2';
    return {
      roundNumber: r.roundNumber,
      player1Score: p1Score,
      player2Score: p2Score,
      roundWinner,
      commentary:
        roundWinner === 'player1'
          ? `${player1Name} brought absolute chaos to Round ${r.roundNumber} and stole the crowd.`
          : roundWinner === 'player2'
          ? `${player2Name} landed a direct comedic hit in Round ${r.roundNumber}!`
          : `Dead heat in Round ${r.roundNumber} — both stickers hit equally hard.`,
    };
  });

  const winnerSlot = p1Total === p2Total ? 'draw' : p1Total > p2Total ? 'player1' : 'player2';
  return {
    winnerSlot,
    player1TotalScore: p1Total,
    player2TotalScore: p2Total,
    roundResults,
    mvpRound: 3,
    mvpPlayer: winnerSlot === 'player2' ? 'player2' : 'player1',
    finalVerdict:
      winnerSlot === 'draw'
        ? `An unbelievable tie between ${player1Name} and ${player2Name}! Run it back!`
        : `${winnerSlot === 'player1' ? player1Name : player2Name} takes the crown with top-tier sticker energy!`,
    usedFallback: true,
  };
}

export async function judgeStickerBattle({ mode, player1Name, player2Name, rounds }) {
  const ai = getClient();
  if (!ai) {
    return buildFallbackVerdict(player1Name, player2Name, rounds);
  }

  try {
    const parts = [
      {
        text: `You are the hilarious, sharp-witted AI Judge of "Mister Sticker", a 3-round WhatsApp sticker battle at a college exhibition.
Mode: ${mode}
Player 1: ${player1Name}
Player 2: ${player2Name}

Evaluate all 3 rounds based on the actual sticker images attached below (Humor, Creativity, and Relevance to each round's scenario).
Respond ONLY with valid JSON matching this exact structure (no markdown fences):
{
  "winnerSlot": "player1" | "player2" | "draw",
  "player1TotalScore": number,
  "player2TotalScore": number,
  "roundResults": [
    {
      "roundNumber": 1,
      "player1Score": number (1-10),
      "player2Score": number (1-10),
      "roundWinner": "player1" | "player2" | "draw",
      "commentary": "1 short witty roast-style sentence"
    }
  ],
  "mvpRound": 1 | 2 | 3,
  "mvpPlayer": "player1" | "player2",
  "finalVerdict": "2 punchy sentences declaring the winner and roasting the loser lightly"
}`,
      },
    ];

    for (const r of rounds) {
      parts.push({
        text: `\n--- ROUND ${r.roundNumber} ---\nScenario: ${r.scenario || 'Freestyle Flex'}\nFirst image is ${player1Name}'s sticker; second image is ${player2Name}'s sticker.`,
      });
      if (r.p1ImageUrl) {
        parts.push({ inlineData: await fetchImageAsBase64(r.p1ImageUrl) });
      }
      if (r.p2ImageUrl) {
        parts.push({ inlineData: await fetchImageAsBase64(r.p2ImageUrl) });
      }
    }

    const response = await ai.models.generateContent({
      model: process.env.GEMINI_JUDGE_MODEL || 'gemini-2.5-flash',
      contents: [{ role: 'user', parts }],
      config: { responseMimeType: 'application/json' },
    });

    const text = response.text?.trim() || '';
    const parsed = JSON.parse(text.replace(/^```json\s*|\s*```$/g, ''));
    return { ...parsed, usedFallback: false };
  } catch (err) {
    console.warn('Gemini Vision judge failed, using fallback:', err.message);
    return buildFallbackVerdict(player1Name, player2Name, rounds);
  }
}
