import express from 'express';
import User from '../models/User.js';
import Battle from '../models/Battle.js';

const router = express.Router();

router.get('/leaderboard', async (_req, res) => {
  try {
    const players = await User.find({ battlesPlayed: { $gt: 0 } })
      .sort({ battleWins: -1, xp: -1 })
      .limit(15)
      .select('username battleWins battlesPlayed xp')
      .lean();

    return res.json({ players });
  } catch (err) {
    console.error('Leaderboard error:', err);
    return res.status(500).json({ error: 'Could not load leaderboard' });
  }
});

router.get('/recent', async (_req, res) => {
  try {
    const battles = await Battle.find({ status: 'finished' })
      .sort({ createdAt: -1 })
      .limit(10)
      .select('roomCode player1Name player2Name mode winnerSlot aiVerdict.finalVerdict createdAt')
      .lean();

    return res.json({ battles });
  } catch (err) {
    console.error('Recent battles error:', err);
    return res.status(500).json({ error: 'Could not load recent battles' });
  }
});

export default router;
