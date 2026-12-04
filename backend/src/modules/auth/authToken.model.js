import mongoose from 'mongoose';

// Persistence is prepared only; activation and session lifecycle remain undecided.
const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', default: null, immutable: true },
  purpose: { type: String, enum: ['ACTIVATION', 'PASSWORD_RESET'], required: true, immutable: true },
  tokenDigest: { type: String, required: true, select: false, match: /^[a-f0-9]{64}$/, immutable: true },
  expiresAt: { type: Date, required: true, immutable: true },
  consumedAt: Date,
  revokedAt: Date,
}, { timestamps: { createdAt: true, updatedAt: false }, collection: 'authTokens', strict: 'throw', bufferCommands: false,
  toJSON: { transform: hideDigest }, toObject: { transform: hideDigest } });
function hideDigest(_doc, ret) { delete ret.tokenDigest; return ret; }
schema.index({ tokenDigest: 1 }, { unique: true });
schema.index({ userId: 1, purpose: 1 });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const AuthToken = mongoose.model('AuthToken', schema);
