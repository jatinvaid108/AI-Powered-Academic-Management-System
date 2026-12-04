import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', default: null, immutable: true },
  purpose: { type: String, enum: ['ACTIVATION', 'PASSWORD_RESET', 'REFRESH'], required: true, immutable: true },
  sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'AuthSession', default: null, immutable: true },
  tokenDigest: { type: String, required: true, select: false, match: /^[a-f0-9]{64}$/, immutable: true },
  expiresAt: { type: Date, required: true, immutable: true },
  consumedAt: Date,
  revokedAt: Date,
}, { timestamps: { createdAt: true, updatedAt: false }, collection: 'authTokens', strict: 'throw', bufferCommands: false,
  toJSON: { transform: hideDigest }, toObject: { transform: hideDigest } });
function hideDigest(_doc, ret) { delete ret.tokenDigest; return ret; }
schema.pre('validate', function () {
  if ((this.purpose === 'REFRESH') !== (this.sessionId != null)) this.invalidate('sessionId', 'Refresh tokens require a session; one-time tokens do not');
});
schema.index({ tokenDigest: 1 }, { unique: true });
schema.index({ userId: 1, purpose: 1 });
schema.index({ sessionId: 1, purpose: 1, consumedAt: 1 });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const AuthToken = mongoose.model('AuthToken', schema);
