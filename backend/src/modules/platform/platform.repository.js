import { School } from '../schools/school.model.js';
import { User } from '../users/user.model.js';
import { DemoRequest } from '../demoRequests/demoRequest.model.js';
import { AuditEvent } from '../audit/auditEvent.model.js';
import { AuthSession } from '../auth/authSession.model.js';
import { AuthToken } from '../auth/authToken.model.js';
import mongoose from 'mongoose';

async function transaction(work) {
  const session = await mongoose.startSession();
  try { let result; await session.withTransaction(async () => { result = await work(session); }); return result; }
  finally { await session.endSession(); }
}
async function requireSchoolIndex() {
  const indexes = await School.collection.indexes();
  if (!indexes.some((index) => index.unique && JSON.stringify(index.key) === JSON.stringify({ schoolCode: 1 }) && !index.partialFilterExpression && !index.sparse)) throw Object.assign(new Error('School index unavailable'), { status: 503, code: 'SERVICE_UNAVAILABLE' });
}
function hasIndex(indexes, key, { unique = false } = {}) {
  return indexes.some((index) => JSON.stringify(index.key) === JSON.stringify(key) && (!unique || index.unique));
}
async function requireAccountIndexes() {
  try {
    const [users, tokens, sessions] = await Promise.all([User.collection.indexes(), AuthToken.collection.indexes(), AuthSession.collection.indexes()]);
    if (!hasIndex(users, { emailKey: 1 }, { unique: true }) || !hasIndex(tokens, { tokenDigest: 1 }, { unique: true }) || !hasIndex(sessions, { userId: 1, revokedAt: 1, expiresAt: 1 })) throw new Error('Required account indexes are unavailable');
  } catch {
    throw Object.assign(new Error('Required account indexes are unavailable'), { status: 503, code: 'SERVICE_UNAVAILABLE' });
  }
}
async function audit(session, actor, schoolId, action) {
  await AuditEvent.create([{ actorId: actor, schoolId, action, entityType: 'SCHOOL', entityId: schoolId }], { session });
}
async function auditEntity(session, { actorId, schoolId = null, action, entityType, entityId }) {
  await AuditEvent.create([{ actorId, schoolId, action, entityType, entityId }], { session });
}
function publicSchoolAdmin(admin) {
  const publicAdmin = { ...admin };
  delete publicAdmin.passwordHash;
  delete publicAdmin.authVersion;
  return publicAdmin;
}

export const platformRepository = {
  async dashboard() {
    const [schoolCounts, adminCounts, inquiryCounts, recentSchools, activity] = await Promise.all([
      School.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      User.aggregate([{ $match: { role: 'SCHOOL_ADMIN' } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
      DemoRequest.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      School.find({}, { schoolCode: 1, name: 1, status: 1, createdAt: 1 }).sort({ createdAt: -1, _id: -1 }).limit(5).lean(),
      AuditEvent.find({ action: { $in: ['SCHOOL_STATUS_CHANGED', 'ACCOUNT_CREATED', 'ACCOUNT_STATUS_CHANGED', 'ACTIVATION_ISSUED', 'ACTIVATION_REISSUED', 'DEMO_REQUEST_STATUS_CHANGED'] } }, { schoolId: 1, actorId: 1, action: 1, entityType: 1, entityId: 1, occurredAt: 1 }).sort({ occurredAt: -1, _id: -1 }).limit(10).lean(),
    ]);
    const counts = (items, keys) => Object.fromEntries(keys.map((key) => [key, items.find((item) => item._id === key)?.count ?? 0]));
    const schools = counts(schoolCounts, ['ACTIVE', 'SUSPENDED']);
    return { schools: { ...schools, total: schools.ACTIVE + schools.SUSPENDED }, schoolAdmins: counts(adminCounts, ['INVITED', 'ACTIVE', 'DISABLED']), demoRequests: counts(inquiryCounts, ['NEW', 'CONTACTED', 'CLOSED']), recentSchools, activity };
  },
  async listSchools({ page, limit, search, status, sort }) {
    const filter = {};
    if (status) filter.status = status;
    if (search) { const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); filter.$or = [{ name: { $regex: escaped, $options: 'i' } }, { schoolCode: { $regex: escaped, $options: 'i' } }]; }
    const [items, total] = await Promise.all([School.find(filter).sort(sort === 'name' ? { name: 1, _id: 1 } : { createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(), School.countDocuments(filter)]);
    return { items, total, page, limit };
  },
  async school(id) { return School.findById(id).lean(); },
  async createSchool(data, actor) {
    await requireSchoolIndex();
    return transaction(async (session) => {
      const [school] = await School.create([{ ...data, status: 'ACTIVE' }], { session });
      await audit(session, actor, school._id, 'SCHOOL_CREATED');
      return school.toObject();
    });
  },
  async updateSchool(id, data, actor) {
    return transaction(async (session) => {
      const school = await School.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true, session }).lean();
      if (school) await audit(session, actor, school._id, 'SCHOOL_UPDATED');
      return school;
    });
  },
  async setSchoolStatus(id, status, actor) {
    return transaction(async (session) => {
      const now = new Date();
      const school = await School.findOneAndUpdate({ _id: id, status: status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE' }, { $set: { status, statusChangedAt: now, statusChangedBy: actor } }, { new: true, session }).lean();
      if (!school) return null;
      if (status === 'SUSPENDED') {
        await User.updateMany({ schoolId: id }, { $inc: { authVersion: 1 } }, { session });
        await AuthSession.updateMany({ schoolId: id, revokedAt: null }, { $set: { revokedAt: now, revokedReason: 'SCHOOL_SUSPENDED' } }, { session });
      }
      await audit(session, actor, school._id, 'SCHOOL_STATUS_CHANGED');
      return school;
    });
  },
  async listSchoolAdmins(schoolId, { page, limit, search, status }) {
    const filter = { schoolId, role: 'SCHOOL_ADMIN' };
    if (status) filter.status = status;
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [{ name: { $regex: escaped, $options: 'i' } }, { email: { $regex: escaped, $options: 'i' } }];
    }
    const [items, total] = await Promise.all([
      User.find(filter, { passwordHash: 0, authVersion: 0 }).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      User.countDocuments(filter),
    ]);
    return { items: items.map(publicSchoolAdmin), total, page, limit };
  },
  async createSchoolAdmin({ schoolId, name, email, activationTokenDigest, activationExpiresAt, actorId }) {
    await requireAccountIndexes();
    return transaction(async (session) => {
      const school = await School.findOne({ _id: schoolId, status: 'ACTIVE' }).session(session).lean();
      if (!school) return null;
      const [admin] = await User.create([{ schoolId, role: 'SCHOOL_ADMIN', name, email, status: 'INVITED', createdBy: actorId }], { session });
      await AuthToken.create([{ userId: admin._id, schoolId, purpose: 'ACTIVATION', tokenDigest: activationTokenDigest, expiresAt: activationExpiresAt }], { session });
      await auditEntity(session, { actorId, schoolId, action: 'ACCOUNT_CREATED', entityType: 'USER', entityId: admin._id });
      await auditEntity(session, { actorId, schoolId, action: 'ACTIVATION_ISSUED', entityType: 'USER', entityId: admin._id });
      return publicSchoolAdmin(admin.toObject());
    });
  },
  async reissueActivation({ schoolId, adminId, activationTokenDigest, activationExpiresAt, actorId }) {
    await requireAccountIndexes();
    return transaction(async (session) => {
      const admin = await User.findOne({ _id: adminId, schoolId, role: 'SCHOOL_ADMIN', status: 'INVITED' }).session(session).lean();
      if (!admin) return null;
      const now = new Date();
      await AuthToken.updateMany({ userId: admin._id, purpose: 'ACTIVATION', consumedAt: null, revokedAt: null }, { $set: { revokedAt: now } }, { session });
      await AuthToken.create([{ userId: admin._id, schoolId, purpose: 'ACTIVATION', tokenDigest: activationTokenDigest, expiresAt: activationExpiresAt }], { session });
      await auditEntity(session, { actorId, schoolId, action: 'ACTIVATION_REISSUED', entityType: 'USER', entityId: admin._id });
      return publicSchoolAdmin(admin);
    });
  },
  async setSchoolAdminStatus({ schoolId, adminId, status, actorId }) {
    await requireAccountIndexes();
    return transaction(async (session) => {
      const admin = await User.findOne({ _id: adminId, schoolId, role: 'SCHOOL_ADMIN' }).select('+passwordHash').session(session).lean();
      if (!admin || admin.status === status) return null;
      const canActivate = status === 'ACTIVE' && admin.status === 'DISABLED' && Boolean(admin.passwordHash);
      const canInvite = status === 'INVITED' && admin.status === 'DISABLED' && !admin.passwordHash;
      const canDisable = status === 'DISABLED' && ['INVITED', 'ACTIVE'].includes(admin.status);
      if (!canActivate && !canInvite && !canDisable) return null;
      const now = new Date();
      const update = { $set: { status } };
      if (canDisable) update.$inc = { authVersion: 1 };
      const updated = await User.findByIdAndUpdate(admin._id, update, { new: true, session, runValidators: true }).lean();
      if (canDisable) {
        await AuthSession.updateMany({ userId: admin._id, revokedAt: null }, { $set: { revokedAt: now, revokedReason: 'ACCOUNT_DISABLED' } }, { session });
        await AuthToken.updateMany({ userId: admin._id, consumedAt: null, revokedAt: null }, { $set: { revokedAt: now } }, { session });
      }
      await auditEntity(session, { actorId, schoolId, action: 'ACCOUNT_STATUS_CHANGED', entityType: 'USER', entityId: admin._id });
      return publicSchoolAdmin(updated);
    });
  },
  async listDemoRequests({ page, limit, search, status }) {
    const filter = {};
    if (status) filter.status = status;
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [{ fullName: { $regex: escaped, $options: 'i' } }, { workEmail: { $regex: escaped, $options: 'i' } }, { institutionName: { $regex: escaped, $options: 'i' } }];
    }
    const [items, total] = await Promise.all([
      DemoRequest.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      DemoRequest.countDocuments(filter),
    ]);
    return { items, total, page, limit };
  },
  async demoRequest(id) { return DemoRequest.findById(id).lean(); },
  async setDemoRequestStatus({ id, status, actorId }) {
    return transaction(async (session) => {
      const request = await DemoRequest.findById(id).session(session).lean();
      if (!request || request.status === status) return null;
      const now = new Date();
      const update = status === 'NEW' ? { status, handledBy: null, handledAt: null } : { status, handledBy: actorId, handledAt: now };
      const updated = await DemoRequest.findByIdAndUpdate(id, { $set: update }, { new: true, session, runValidators: true }).lean();
      await auditEntity(session, { actorId, action: 'DEMO_REQUEST_STATUS_CHANGED', entityType: 'DEMO_REQUEST', entityId: updated._id });
      return updated;
    });
  },
};
