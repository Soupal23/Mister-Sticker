import express from 'express';
import { getLeaderboard, getRecentBattles } from '../services/store.js';

const router = express.Router();

router.get('/leaderboard', async (_req, res) => {
  try {
    const players = await getLeaderboard(15);
    return res.json({ players });
  } catch (err) {
    console.error('Leaderboard error:', err);
    return res.status(500).json({ error: 'Could not load leaderboard' });
  }
});

router.get('/recent', async (_req, res) => {
  try {
    const battles = await getRecentBattles(10);
    return res.json({ battles });
  } catch (err) {
    console.error('Recent battles error:', err);
    return res.status(500).json({ error: 'Could not load recent battles' });
  }
});

export default router;
