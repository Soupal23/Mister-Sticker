import mongoose from 'mongoose';

const roundSchema = new mongoose.Schema(
  {
    roundNumber: { type: Number, required: true },
    scenario: { type: String, default: '' },
    p1StickerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Sticker', default: null },
    p2StickerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Sticker', default: null },
    p1ImageUrl: { type: String, default: '' },
    p2ImageUrl: { type: String, default: '' },
  },
  { _id: false }
);

const battleSchema = new mongoose.Schema(
  {
    roomCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
    },
    player1Id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    player1Name: {
      type: String,
      default: 'Player 1',
    },
    player2Id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    player2Name: {
      type: String,
      default: 'Waiting...',
    },
    vsBot: {
      type: Boolean,
      default: false,
    },
    mode: {
      type: String,
      enum: ['themed', 'freestyle'],
      default: 'themed',
    },
    status: {
      type: String,
      enum: ['waiting', 'active', 'judging', 'finished'],
      default: 'waiting',
    },
    rounds: {
      type: [roundSchema],
      default: [],
    },
    winnerSlot: {
      type: String,
      enum: ['player1', 'player2', 'draw', null],
      default: null,
    },
    winnerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    aiVerdict: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
  },
  { timestamps: true }
);

export default mongoose.model('Battle', battleSchema);
