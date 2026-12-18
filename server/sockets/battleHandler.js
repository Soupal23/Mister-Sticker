import { verifyToken } from '../middleware/auth.js';
import {
  createBattleRecord,
  findStickerById,
  findUserById,
  incrementUserStats,
  queryTrendingStickers,
  updateBattleByCode,
} from '../services/store.js';
import { judgeStickerBattle } from '../services/geminiService.js';

const ROUND_DURATION_MS = 25000;
const REVEAL_PAUSE_MS = 3500;
const WAITING_ROOM_TTL_MS = 10 * 60 * 1000;
const FINISHED_ROOM_TTL_MS = 5 * 60 * 1000;
const ABANDONED_ROOM_TTL_MS = 60 * 1000;
const VALID_MODES = new Set(['themed', 'freestyle']);

const SCENARIO_POOL = [
  'When the professor says "this exact question will be on the exam"',
  'Me at 3 AM pretending I still have time before the 9 AM submission',
  'Explaining to your parents why you need ₹500 urgently',
  'When your code finally compiles with 0 errors right before the demo',
  'When someone says "let’s just do a quick 5-minute group meeting"',
  'Seeing your attendance drop to 74.8% right before finals',
  'When your friend says "bro trust me, I studied everything" and fails',
  'Your face when the Wi-Fi dies during a live hackathon pitch',
  'When the viva examiner asks a question from Page 1 of the syllabus',
];

// Active in-memory room states keyed by uppercase roomCode
const rooms = new Map();

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function pickThreeScenarios(mode) {
  if (mode === 'freestyle') {
    return [
      'Round 1 — Freestyle Flex! Drop your best opener.',
      'Round 2 — Escalate the chaos!',
      'Round 3 — Final Knockout Sticker!',
    ];
  }
  const shuffled = [...SCENARIO_POOL].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, 3);
}

function serializeRoom(room) {
  return {
    roomCode: room.roomCode,
    mode: room.mode,
    vsBot: room.vsBot,
    status: room.status,
    currentRound: room.currentRound,
    roundEndsAt: room.roundEndsAt,
    player1: room.player1
      ? { id: room.player1.id, username: room.player1.username, locked: room.p1Locked }
      : null,
    player2: room.player2
      ? { id: room.player2.id, username: room.player2.username, locked: room.p2Locked }
      : null,
    rounds: room.rounds.map((r) => ({
      roundNumber: r.roundNumber,
      scenario: r.scenario,
      revealed: r.revealed,
      p1ImageUrl: r.revealed ? r.p1ImageUrl : null,
      p2ImageUrl: r.revealed ? r.p2ImageUrl : null,
      p1Title: r.revealed ? r.p1Title : null,
      p2Title: r.revealed ? r.p2Title : null,
    })),
    verdict: room.verdict,
  };
}

async function pickBotSticker(usedIds) {
  const all = await queryTrendingStickers({ limit: 30 });
  const candidates = all.filter((s) => !usedIds.has(String(s._id)));
  const pool = candidates.length > 0 ? candidates : all;
  if (!pool.length) return null;
  const chosen = pool[Math.floor(Math.random() * pool.length)];
  usedIds.add(String(chosen._id));
  return chosen;
}

export function registerBattleHandlers(io) {
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('Authentication required'));
      const decoded = verifyToken(token);
      const user = await findUserById(decoded.userId);
      if (!user) return next(new Error('User not found'));
      socket.user = { id: String(user._id), username: user.username };
      next();
    } catch (_err) {
      next(new Error('Invalid token'));
    }
  });

  function clearTimer(room) {
    if (room.timer) {
      clearTimeout(room.timer);
      room.timer = null;
    }
  }

  function clearCleanupTimer(room) {
    if (room.cleanupTimer) {
      clearTimeout(room.cleanupTimer);
      room.cleanupTimer = null;
    }
  }

  function deleteRoom(roomCode) {
    const room = rooms.get(roomCode);
    if (!room) return;
    clearTimer(room);
    clearCleanupTimer(room);
    rooms.delete(roomCode);
  }

  function scheduleRoomCleanup(room, delayMs) {
    clearCleanupTimer(room);
    room.cleanupTimer = setTimeout(() => {
      deleteRoom(room.roomCode);
    }, delayMs);
  }

  function startRound(room, roundNumber) {
    clearTimer(room);
    room.status = 'active';
    room.currentRound = roundNumber;
    room.p1Locked = false;
    room.p2Locked = false;
    room.roundEndsAt = Date.now() + ROUND_DURATION_MS;

    io.to(room.roomCode).emit('room_state', serializeRoom(room));

    room.timer = setTimeout(() => {
      autoFillAndReveal(room).catch((err) => console.error('Auto-fill error:', err));
    }, ROUND_DURATION_MS + 300);
  }

  async function autoFillAndReveal(room) {
    const round = room.rounds[room.currentRound - 1];
    if (!round || round.revealed) return;

    if (!round.p1StickerId) {
      const fallback = await pickBotSticker(room.botUsedStickers);
      if (fallback) {
        round.p1StickerId = fallback._id;
        round.p1ImageUrl = fallback.imageUrl;
        round.p1Title = fallback.title;
        room.p1Locked = true;
      }
    }

    if (!round.p2StickerId) {
      const fallback = await pickBotSticker(room.botUsedStickers);
      if (fallback) {
        round.p2StickerId = fallback._id;
        round.p2ImageUrl = fallback.imageUrl;
        round.p2Title = fallback.title;
        room.p2Locked = true;
      }
    }

    await revealCurrentRound(room);
  }

  async function revealCurrentRound(room) {
    clearTimer(room);
    const round = room.rounds[room.currentRound - 1];
    if (!round || round.revealed) return;

    round.revealed = true;
    room.roundEndsAt = null;
    io.to(room.roomCode).emit('round_reveal', {
      roundNumber: round.roundNumber,
      round,
      state: serializeRoom(room),
    });

    if (room.currentRound < 3) {
      room.timer = setTimeout(() => {
        startRound(room, room.currentRound + 1);
      }, REVEAL_PAUSE_MS);
    } else {
      room.timer = setTimeout(() => {
        runJudge(room).catch((err) => console.error('Judge error:', err));
      }, REVEAL_PAUSE_MS);
    }
  }

  async function runJudge(room) {
    room.status = 'judging';
    io.to(room.roomCode).emit('room_state', serializeRoom(room));

    const verdict = await judgeStickerBattle({
      mode: room.mode,
      player1Name: room.player1.username,
      player2Name: room.player2.username,
      rounds: room.rounds,
    });

    room.status = 'finished';
    room.verdict = verdict;

    const winnerId =
      verdict.winnerSlot === 'player1'
        ? room.player1.id
        : verdict.winnerSlot === 'player2' && !room.vsBot
        ? room.player2.id
        : null;

    await updateBattleByCode(room.roomCode, {
      status: 'finished',
      rounds: room.rounds.map((r) => ({
        roundNumber: r.roundNumber,
        scenario: r.scenario,
        p1StickerId: r.p1StickerId,
        p2StickerId: r.p2StickerId,
        p1ImageUrl: r.p1ImageUrl,
        p2ImageUrl: r.p2ImageUrl,
      })),
      winnerSlot: verdict.winnerSlot || 'draw',
      winnerId,
      aiVerdict: verdict,
    });

    // Update XP & battle wins for human players
    await incrementUserStats(room.player1.id, {
      played: 1,
      wins: verdict.winnerSlot === 'player1' ? 1 : 0,
      xp: verdict.winnerSlot === 'player1' ? 100 : 35,
    }).catch(() => {});

    if (!room.vsBot && room.player2?.id) {
      await incrementUserStats(room.player2.id, {
        played: 1,
        wins: verdict.winnerSlot === 'player2' ? 1 : 0,
        xp: verdict.winnerSlot === 'player2' ? 100 : 35,
      }).catch(() => {});
    }

    io.to(room.roomCode).emit('battle_verdict', {
      verdict,
      state: serializeRoom(room),
    });

    scheduleRoomCleanup(room, FINISHED_ROOM_TTL_MS);
  }

  io.on('connection', (socket) => {
    socket.on('create_room', async ({ mode = 'themed', vsBot = false } = {}, cb) => {
      try {
        const normalizedMode = VALID_MODES.has(mode) ? mode : 'themed';
        let roomCode = generateRoomCode();
        while (rooms.has(roomCode)) roomCode = generateRoomCode();

        const scenarios = pickThreeScenarios(normalizedMode);
        const rounds = scenarios.map((scenario, idx) => ({
          roundNumber: idx + 1,
          scenario,
          p1StickerId: null,
          p2StickerId: null,
          p1ImageUrl: '',
          p2ImageUrl: '',
          p1Title: '',
          p2Title: '',
          revealed: false,
        }));

        const room = {
          roomCode,
          mode: normalizedMode,
          vsBot: Boolean(vsBot),
          status: vsBot ? 'active' : 'waiting',
          currentRound: vsBot ? 1 : 0,
          roundEndsAt: null,
          player1: { ...socket.user, socketId: socket.id },
          player2: vsBot ? { id: 'bot', username: 'MisterBot 🤖', socketId: null } : null,
          p1Locked: false,
          p2Locked: false,
          rounds,
          verdict: null,
          timer: null,
          cleanupTimer: null,
          botUsedStickers: new Set(),
        };

        rooms.set(roomCode, room);
        socket.join(roomCode);

        await createBattleRecord({
          roomCode,
          player1Id: socket.user.id,
          player1Name: socket.user.username,
          player2Name: vsBot ? 'MisterBot 🤖' : 'Waiting...',
          vsBot: Boolean(vsBot),
          mode: normalizedMode,
          status: room.status,
        });

        cb?.({ ok: true, roomCode, state: serializeRoom(room) });

        if (vsBot) {
          startRound(room, 1);
        } else {
          scheduleRoomCleanup(room, WAITING_ROOM_TTL_MS);
          io.to(roomCode).emit('room_state', serializeRoom(room));
        }
      } catch (err) {
        console.error('create_room error:', err);
        cb?.({ ok: false, error: 'Could not create battle room' });
      }
    });

    socket.on('join_room', async ({ roomCode } = {}, cb) => {
      try {
        const code = String(roomCode || '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          return cb?.({ ok: false, error: 'Battle room not found or expired' });
        }

        const isP1 = room.player1?.id === socket.user.id;
        const isP2 = room.player2?.id === socket.user.id;

        if (!isP1 && !isP2) {
          if (room.player2) {
            return cb?.({ ok: false, error: 'This battle room is already full' });
          }
          room.player2 = { ...socket.user, socketId: socket.id };
          await updateBattleByCode(code, {
            player2Id: socket.user.id,
            player2Name: socket.user.username,
            status: 'active',
          });
        } else if (isP1) {
          room.player1.socketId = socket.id;
        } else if (isP2) {
          room.player2.socketId = socket.id;
        }

        socket.join(code);
        clearCleanupTimer(room);
        cb?.({ ok: true, roomCode: code, state: serializeRoom(room) });

        if (room.status === 'waiting' && room.player1 && room.player2) {
          startRound(room, 1);
        } else {
          io.to(code).emit('room_state', serializeRoom(room));
        }
      } catch (err) {
        console.error('join_room error:', err);
        cb?.({ ok: false, error: 'Could not join room' });
      }
    });

    socket.on('submit_sticker', async ({ roomCode, stickerId } = {}, cb) => {
      try {
        const code = String(roomCode || '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room || room.status !== 'active') {
          return cb?.({ ok: false, error: 'Round is not accepting submissions' });
        }

        const round = room.rounds[room.currentRound - 1];
        if (!round || round.revealed) {
          return cb?.({ ok: false, error: 'Round already revealed' });
        }

        const sticker = await findStickerById(stickerId);
        if (!sticker) {
          return cb?.({ ok: false, error: 'Sticker not found' });
        }

        const isP1 = room.player1?.id === socket.user.id;
        const isP2 = room.player2?.id === socket.user.id;
        if (!isP1 && !isP2) {
          return cb?.({ ok: false, error: 'You are not a player in this room' });
        }

        if ((isP1 && room.p1Locked) || (isP2 && room.p2Locked)) {
          return cb?.({ ok: false, error: 'You already locked in a sticker for this round' });
        }

        if (isP1) {
          round.p1StickerId = sticker._id;
          round.p1ImageUrl = sticker.imageUrl;
          round.p1Title = sticker.title;
          room.p1Locked = true;
        } else if (isP2) {
          round.p2StickerId = sticker._id;
          round.p2ImageUrl = sticker.imageUrl;
          round.p2Title = sticker.title;
          room.p2Locked = true;
        }

        // If playing solo vs. Bot, Bot locks in right after Player 1
        if (room.vsBot && room.p1Locked && !room.p2Locked) {
          const botChoice = await pickBotSticker(room.botUsedStickers);
          if (botChoice) {
            round.p2StickerId = botChoice._id;
            round.p2ImageUrl = botChoice.imageUrl;
            round.p2Title = botChoice.title;
            room.p2Locked = true;
          }
        }

        cb?.({ ok: true });
        io.to(code).emit('room_state', serializeRoom(room));

        if (room.p1Locked && room.p2Locked) {
          await revealCurrentRound(room);
        }
      } catch (err) {
        console.error('submit_sticker error:', err);
        cb?.({ ok: false, error: 'Could not submit sticker' });
      }
    });

    socket.on('disconnect', () => {
      for (const room of rooms.values()) {
        if (room.player1?.socketId === socket.id) {
          room.player1.socketId = null;
        }
        if (room.player2?.socketId === socket.id) {
          room.player2.socketId = null;
        }
        if (room.status === 'waiting' && !room.player1?.socketId && !room.player2?.socketId) {
          scheduleRoomCleanup(room, ABANDONED_ROOM_TTL_MS);
        }
      }
    });
  });
}
