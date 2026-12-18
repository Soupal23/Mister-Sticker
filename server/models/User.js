import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 30,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      unique: true,
      sparse: true,
    },
    passwordHash: {
      type: String,
    },
    avatarUrl: {
      type: String,
      default: '',
    },
    whatsappNumber: {
      type: String,
      trim: true,
      default: '',
    },
    isGuest: {
      type: Boolean,
      default: false,
    },
    battleWins: {
      type: Number,
      default: 0,
    },
    battlesPlayed: {
      type: Number,
      default: 0,
    },
    xp: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

userSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this._id,
    username: this.username,
    email: this.email || null,
    avatarUrl: this.avatarUrl,
    whatsappNumber: this.whatsappNumber,
    isGuest: this.isGuest,
    battleWins: this.battleWins,
    battlesPlayed: this.battlesPlayed,
    xp: this.xp,
  };
};

export default mongoose.model('User', userSchema);
