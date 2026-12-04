import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', default: null, immutable: true },
  expiresAt: { type: Date, required: true, immutable: true },
  csrfTokenDigest: { type: String, required: true, select: false, match: /^[a-f0-9]{64}$/ },
  revokedAt: Date,
  revokedReason: { type: String, enum: ['LOGOUT', 'REFRESH_REUSE', 'PASSWORD_CHANGED', 'ACCOUNT_DISABLED', 'SCHOOL_SUSPENDED', 'PERMISSION_CHANGED'] },
  lastUsedAt: Date,
}, { timestamps: true, collection: 'authSessions', strict: 'throw', bufferCommands: false,
  toJSON: { transform: hideSensitive }, toObject: { transform: hideSensitive } });

function hideSensitive(_doc, ret) { delete ret.csrfTokenDigest; return ret; }
schema.index({ userId: 1, revokedAt: 1, expiresAt: 1 });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const AuthSession = mongoose.model('AuthSession', schema);
