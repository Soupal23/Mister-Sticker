import mongoose from 'mongoose';

const stickerSchema = new mongoose.Schema(
  {
    creatorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    prompt: {
      type: String,
      default: '',
    },
    imageUrl: {
      type: String,
      required: true,
    },
    source: {
      type: String,
      enum: ['telegram', 'reddit', 'ai', 'community'],
      required: true,
      default: 'community',
    },
    externalId: {
      type: String,
      default: undefined,
    },
    packTitle: {
      type: String,
      default: '',
    },
    category: {
      type: String,
      default: 'Memes',
    },
    tags: {
      type: [String],
      default: [],
    },
    trendingScore: {
      type: Number,
      default: 0,
    },
    likesCount: {
      type: Number,
      default: 0,
    },
    likedBy: {
      type: [mongoose.Schema.Types.ObjectId],
      ref: 'User',
      default: [],
    },
  },
  { timestamps: true }
);

stickerSchema.index(
  { source: 1, externalId: 1 },
  {
    unique: true,
    partialFilterExpression: { externalId: { $type: 'string' } },
  }
);
stickerSchema.index({ trendingScore: -1, createdAt: -1 });
stickerSchema.index({ title: 'text', tags: 'text', packTitle: 'text' });

export default mongoose.model('Sticker', stickerSchema);
