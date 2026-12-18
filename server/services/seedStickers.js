import Sticker from '../models/Sticker.js';
import { ingestNormalizedSticker } from './stickerProcessor.js';

const STARTER_STICKERS = [
  {
    id: 'seed_exam_3am',
    title: '3 AM Exam Prep',
    top: 'ME AT 3 AM',
    bottom: 'BEFORE EXAM',
    emoji: '☕',
    bg: '#1e1b4b',
    accent: '#818cf8',
    category: 'College Life',
    tags: ['college', 'exam', 'coffee', '3am'],
    score: 260,
  },
  {
    id: 'seed_works_on_my_machine',
    title: 'Works On My Machine',
    top: 'WORKS ON',
    bottom: 'MY MACHINE',
    emoji: '💻',
    bg: '#064e3b',
    accent: '#34d399',
    category: 'College Life',
    tags: ['coding', 'bug', 'demo', 'hackathon'],
    score: 245,
  },
  {
    id: 'seed_viva_blank',
    title: 'Viva Mind Blank',
    top: 'VIVA QUESTION 1:',
    bottom: 'NO THOUGHTS',
    emoji: '😶',
    bg: '#4c1d95',
    accent: '#c084fc',
    category: 'College Life',
    tags: ['viva', 'college', 'blank', 'panic'],
    score: 230,
  },
  {
    id: 'seed_chai_break',
    title: 'Chai Break Needed',
    top: 'FIRST CHAI',
    bottom: 'THEN CODE',
    emoji: '🫖',
    bg: '#78350f',
    accent: '#fbbf24',
    category: 'Desi Memes',
    tags: ['chai', 'desi', 'mood', 'break'],
    score: 220,
  },
  {
    id: 'seed_attendance_74',
    title: '74% Attendance',
    top: 'ATTENDANCE:',
    bottom: '74.9% PAIN',
    emoji: '📉',
    bg: '#7f1d1d',
    accent: '#f87171',
    category: 'College Life',
    tags: ['attendance', 'college', 'pain'],
    score: 215,
  },
  {
    id: 'seed_seen_zone',
    title: 'Left On Read',
    top: 'SEEN 2 HRS AGO',
    bottom: 'STILL TYPING...',
    emoji: '👀',
    bg: '#1e3a8a',
    accent: '#60a5fa',
    category: 'Reactions',
    tags: ['chat', 'whatsapp', 'reaction', 'seen'],
    score: 205,
  },
  {
    id: 'seed_bro_really',
    title: 'Bro Really Said That',
    top: 'BRO REALLY',
    bottom: 'SAID THAT?!',
    emoji: '💀',
    bg: '#27272a',
    accent: '#e4e4e7',
    category: 'Memes',
    tags: ['skull', 'bruh', 'reaction', 'meme'],
    score: 195,
  },
  {
    id: 'seed_hackathon_win',
    title: 'Ship It Live',
    top: 'NO TESTS',
    bottom: 'SHIP IT LIVE!',
    emoji: '🚀',
    bg: '#134e4a',
    accent: '#2dd4bf',
    category: 'Memes',
    tags: ['hackathon', 'ship', 'deploy', 'fire'],
    score: 190,
  },
];

function buildSvgSticker({ top, bottom, emoji, bg, accent }) {
  const esc = (s) =>
    String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  return Buffer.from(`
    <svg width="512" height="512" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
      <rect x="20" y="20" width="472" height="472" rx="76" fill="#ffffff"/>
      <rect x="36" y="36" width="440" height="440" rx="64" fill="${bg}"/>
      <rect x="46" y="46" width="420" height="420" rx="56" fill="none" stroke="${accent}" stroke-width="6" stroke-dasharray="14 10" opacity="0.65"/>
      <text x="256" y="130" text-anchor="middle" font-family="Arial Black, Impact, sans-serif" font-size="40" font-weight="900" fill="#ffffff">${esc(top)}</text>
      <text x="256" y="295" text-anchor="middle" font-size="140">${emoji}</text>
      <text x="256" y="425" text-anchor="middle" font-family="Arial Black, Impact, sans-serif" font-size="40" font-weight="900" fill="${accent}">${esc(bottom)}</text>
    </svg>
  `);
}

export async function ensureStarterStickers() {
  const count = await Sticker.countDocuments();
  if (count > 0) return { seeded: 0 };

  let seeded = 0;
  for (const item of STARTER_STICKERS) {
    try {
      const svgBuffer = buildSvgSticker(item);
      await ingestNormalizedSticker({
        buffer: svgBuffer,
        source: 'community',
        externalId: item.id,
        title: item.title,
        packTitle: 'Starter Exhibition Pack',
        category: item.category,
        tags: item.tags,
        trendingScore: item.score,
      });
      seeded++;
    } catch (err) {
      console.warn(`Seed sticker ${item.id} failed:`, err.message);
    }
  }
  console.log(`Seeded ${seeded} starter WhatsApp-ready .webp stickers`);
  return { seeded };
}
