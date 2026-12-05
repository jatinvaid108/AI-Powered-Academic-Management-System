import { afterEach, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { createMongoAuthRepository } from '../src/modules/auth/auth.repository.js';
import { User } from '../src/modules/users/user.model.js';
import { AuthToken } from '../src/modules/auth/authToken.model.js';
import { AuthSession } from '../src/modules/auth/authSession.model.js';
import { AuditEvent } from '../src/modules/audit/auditEvent.model.js';

afterEach(() => vi.restoreAllMocks());

it('refuses a password reset for a disabled user and aborts the transaction', async () => {
  vi.spyOn(User.collection, 'indexes').mockResolvedValue([{ key: { emailKey: 1 }, unique: true }]);
  vi.spyOn(AuthToken.collection, 'indexes').mockResolvedValue([{ key: { tokenDigest: 1 }, unique: true }]);
  vi.spyOn(AuthSession.collection, 'indexes').mockResolvedValue([{ key: { userId: 1, revokedAt: 1, expiresAt: 1 } }]);
  const session = { withTransaction: async (work) => work(), endSession: vi.fn() };
  vi.spyOn(mongoose, 'startSession').mockResolvedValue(session);
  const userId = new mongoose.Types.ObjectId();
  vi.spyOn(AuthToken, 'findOneAndUpdate').mockReturnValue({ lean: async () => ({ userId }) });
  const update = vi.spyOn(User, 'findOneAndUpdate').mockReturnValue({ select: () => ({ lean: async () => null }) });
  const audit = vi.spyOn(AuditEvent, 'create');
  await expect(createMongoAuthRepository().consumeOneTimeToken({ digest: 'a'.repeat(64), purpose: 'PASSWORD_RESET', passwordHash: 'test-hash', now: new Date() })).rejects.toThrow('Account status changed');
  expect(update.mock.calls[0][0]).toEqual({ _id: userId, status: 'ACTIVE' });
  expect(audit).not.toHaveBeenCalled();
  expect(session.endSession).toHaveBeenCalled();
});
