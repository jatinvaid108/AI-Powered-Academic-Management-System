import mongoose from 'mongoose';
import { User, normalizeEmail } from '../users/user.model.js';
import { School } from '../schools/school.model.js';
import { AuthToken } from './authToken.model.js';
import { AuthSession } from './authSession.model.js';
import { AuditEvent } from '../audit/auditEvent.model.js';

export class AuthPersistenceError extends Error {
  constructor(message = 'Authentication persistence is unavailable') {
    super(message);
    this.code = 'SERVICE_UNAVAILABLE';
    this.status = 503;
  }
}

async function transaction(work) {
  const dbSession = await mongoose.startSession();
  try {
    let result;
    await dbSession.withTransaction(async () => { result = await work(dbSession); });
    return result;
  } finally { await dbSession.endSession(); }
}

function requiredIndexesPresent(indexes, required) {
  return required.every(({ key, unique = false }) => indexes.some((index) => JSON.stringify(index.key) === JSON.stringify(key) && (!unique || index.unique)));
}

export function createMongoAuthRepository() {
  let indexesChecked = false;
  async function requireIndexes() {
    if (indexesChecked) return;
    try {
      const [users, tokens, sessions] = await Promise.all([User.collection.indexes(), AuthToken.collection.indexes(), AuthSession.collection.indexes()]);
      if (!requiredIndexesPresent(users, [{ key: { emailKey: 1 }, unique: true }]) || !requiredIndexesPresent(tokens, [{ key: { tokenDigest: 1 }, unique: true }]) || !requiredIndexesPresent(sessions, [{ key: { userId: 1, revokedAt: 1, expiresAt: 1 } }])) throw new Error('Required authentication indexes are unavailable');
      indexesChecked = true;
    } catch { throw new AuthPersistenceError('Required authentication indexes are unavailable'); }
  }
  return {
    async findUserForLogin(email) { return User.findOne({ emailKey: normalizeEmail(email) }).select('+passwordHash').lean(); },
    async getPrincipal(userId) {
      const user = await User.findById(userId).lean();
      if (!user) return null;
      const school = user.schoolId ? await School.findById(user.schoolId).lean() : null;
      return { user, school };
    },
    async getSession(sessionId) { return AuthSession.findById(sessionId).select('+csrfTokenDigest').lean(); },
    async getSessionByRefreshDigest(refreshTokenDigest) {
      const token = await AuthToken.findOne({ tokenDigest: refreshTokenDigest, purpose: 'REFRESH' }).lean();
      return token ? AuthSession.findById(token.sessionId).select('+csrfTokenDigest').lean() : null;
    },
    async createSession({ user, expiresAt, csrfTokenDigest, refreshTokenDigest }) {
      await requireIndexes();
      return transaction(async (dbSession) => {
        const [session] = await AuthSession.create([{ userId: user._id, schoolId: user.schoolId, expiresAt, csrfTokenDigest }], { session: dbSession });
        await AuthToken.create([{ userId: user._id, schoolId: user.schoolId, purpose: 'REFRESH', sessionId: session._id, tokenDigest: refreshTokenDigest, expiresAt }], { session: dbSession });
        return session.toObject();
      });
    },
    async rotateRefresh({ refreshTokenDigest, nextRefreshTokenDigest, csrfTokenDigest, now }) {
      await requireIndexes();
      return transaction(async (dbSession) => {
        const token = await AuthToken.findOne({ tokenDigest: refreshTokenDigest, purpose: 'REFRESH' }).session(dbSession).lean();
        if (!token) return { outcome: 'invalid' };
        const session = await AuthSession.findById(token.sessionId).session(dbSession).lean();
        if (!session || session.revokedAt || session.expiresAt <= now || token.revokedAt || token.expiresAt <= now) return { outcome: 'invalid' };
        const consumed = await AuthToken.findOneAndUpdate({ _id: token._id, consumedAt: null, revokedAt: null, expiresAt: { $gt: now } }, { $set: { consumedAt: now } }, { new: true, session: dbSession }).lean();
        if (!consumed) {
          await AuthSession.updateOne({ _id: session._id, revokedAt: null }, { $set: { revokedAt: now, revokedReason: 'REFRESH_REUSE' } }, { session: dbSession });
          await AuthToken.updateMany({ sessionId: session._id, consumedAt: null }, { $set: { revokedAt: now } }, { session: dbSession });
          return { outcome: 'reused' };
        }
        await AuthToken.create([{ userId: token.userId, schoolId: token.schoolId, purpose: 'REFRESH', sessionId: session._id, tokenDigest: nextRefreshTokenDigest, expiresAt: session.expiresAt }], { session: dbSession });
        await AuthSession.updateOne({ _id: session._id, revokedAt: null }, { $set: { csrfTokenDigest, lastUsedAt: now } }, { session: dbSession });
        return { outcome: 'rotated', session: { ...session, csrfTokenDigest } };
      });
    },
    async revokeByRefreshDigest(refreshTokenDigest, now, reason = 'LOGOUT') {
      await requireIndexes();
      return transaction(async (dbSession) => {
        const token = await AuthToken.findOne({ tokenDigest: refreshTokenDigest, purpose: 'REFRESH' }).session(dbSession).lean();
        if (!token) return null;
        await AuthSession.updateOne({ _id: token.sessionId, revokedAt: null }, { $set: { revokedAt: now, revokedReason: reason } }, { session: dbSession });
        await AuthToken.updateMany({ sessionId: token.sessionId, consumedAt: null }, { $set: { revokedAt: now } }, { session: dbSession });
        return AuthSession.findById(token.sessionId).select('+csrfTokenDigest').session(dbSession).lean();
      });
    },
    async consumeOneTimeToken({ digest, purpose, passwordHash, now }) {
      await requireIndexes();
      return transaction(async (dbSession) => {
        const token = await AuthToken.findOneAndUpdate({ tokenDigest: digest, purpose, consumedAt: null, revokedAt: null, expiresAt: { $gt: now } }, { $set: { consumedAt: now } }, { new: true, session: dbSession }).lean();
        if (!token) return null;
        const status = purpose === 'ACTIVATION' ? 'ACTIVE' : undefined;
        const user = await User.findOneAndUpdate({ _id: token.userId, ...(status ? { status: 'INVITED' } : {}) }, { $set: { passwordHash, ...(status ? { status } : {}) }, $inc: { authVersion: 1 } }, { new: true, session: dbSession }).select('+passwordHash').lean();
        if (!user) throw new AuthPersistenceError('Account status changed');
        await AuthSession.updateMany({ userId: user._id, revokedAt: null }, { $set: { revokedAt: now, revokedReason: 'PASSWORD_CHANGED' } }, { session: dbSession });
        await AuditEvent.create([{ schoolId: user.schoolId, actorId: user._id, action: 'PASSWORD_CHANGED', entityType: 'USER', entityId: user._id, occurredAt: now }], { session: dbSession });
        return user;
      });
    },
    async requestPasswordReset({ user, digest, expiresAt, now }) {
      await requireIndexes();
      return transaction(async (dbSession) => {
        await AuthToken.updateMany({ userId: user._id, purpose: 'PASSWORD_RESET', consumedAt: null }, { $set: { revokedAt: now } }, { session: dbSession });
        await AuthToken.create([{ userId: user._id, schoolId: user.schoolId, purpose: 'PASSWORD_RESET', tokenDigest: digest, expiresAt }], { session: dbSession });
      });
    },
    async changePassword({ userId, passwordHash, now }) {
      await requireIndexes();
      return transaction(async (dbSession) => {
        const user = await User.findOneAndUpdate({ _id: userId, status: 'ACTIVE' }, { $set: { passwordHash }, $inc: { authVersion: 1 } }, { new: true, session: dbSession }).select('+passwordHash').lean();
        if (!user) return null;
        await AuthSession.updateMany({ userId, revokedAt: null }, { $set: { revokedAt: now, revokedReason: 'PASSWORD_CHANGED' } }, { session: dbSession });
        await AuditEvent.create([{ schoolId: user.schoolId, actorId: user._id, action: 'PASSWORD_CHANGED', entityType: 'USER', entityId: user._id, occurredAt: now }], { session: dbSession });
        return user;
      });
    },
    async revokeUserSessions({ userId, reason, now }) {
      await requireIndexes();
      return transaction(async (dbSession) => {
        const activeSessions = await AuthSession.find({ userId, revokedAt: null, expiresAt: { $gt: now } }).session(dbSession).select('_id').lean();
        if (!activeSessions.length) return 0;
        const sessionIds = activeSessions.map((session) => session._id);
        await AuthSession.updateMany({ _id: { $in: sessionIds }, revokedAt: null }, { $set: { revokedAt: now, revokedReason: reason } }, { session: dbSession });
        await AuthToken.updateMany({ sessionId: { $in: sessionIds }, consumedAt: null }, { $set: { revokedAt: now } }, { session: dbSession });
        return sessionIds.length;
      });
    },
  };
}
