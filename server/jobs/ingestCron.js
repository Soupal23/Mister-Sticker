import cron from 'node-cron';
import { runTelegramSeedIngest } from '../services/telegramIngest.js';
import { runRedditMemeIngest } from '../services/redditIngest.js';

export async function runFullTrendingIngest() {
  console.log('Running trending sticker ingestion (Telegram + Reddit)...');
  const [telegram, reddit] = await Promise.all([
    runTelegramSeedIngest(),
    runRedditMemeIngest(),
  ]);
  console.log('Trending ingestion complete:', JSON.stringify({ telegram, reddit }));
  return { telegram, reddit };
}

export function startIngestCron() {
  // Run daily at 6:00 AM server time
  cron.schedule('0 6 * * *', () => {
    runFullTrendingIngest().catch((err) => {
      console.error('Scheduled ingest failed:', err);
    });
  });
}
