import mongoose from 'mongoose';
import { AcademicSession } from '../academic/academicSession.model.js';
import { AcademicClass } from '../academic/class.model.js';
import { Subject } from '../academic/subject.model.js';
import { TeacherAssignment } from '../academic/teacherAssignment.model.js';
import { Student } from '../students/student.model.js';
import { Enrollment } from '../students/enrollment.model.js';
import { User, normalizeEmail } from '../users/user.model.js';
import { AuthToken } from '../auth/authToken.model.js';
import { AuthSession } from '../auth/authSession.model.js';
import { AuditEvent } from '../audit/auditEvent.model.js';
import { key } from './admin.validation.js';
import { attendanceRepository } from '../attendance/attendance.repository.js';

function regex(value) { return new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'); }
function publicUser(user) { const value = { ...user }; delete value.passwordHash; delete value.authVersion; return value; }
function rollKey(value) { return value ? key(value) : undefined; }
function transaction(work) {
  return mongoose.startSession().then(async (session) => {
    try { let result; await session.withTransaction(async () => { result = await work(session); }); return result; }
    finally { await session.endSession(); }
  });
}
function failure(message = 'Required database indexes are unavailable') { return Object.assign(new Error(message), { status: 503, code: 'SERVICE_UNAVAILABLE' }); }
function hasIndex(indexes, expected, unique = false) { return indexes.some((index) => JSON.stringify(index.key) === JSON.stringify(expected) && (!unique || index.unique)); }
async function requireIndexes() {
  try {
    const [sessions, classes, subjects, assignments, students, enrollments, users, tokens, authSessions] = await Promise.all([
      AcademicSession.collection.indexes(), AcademicClass.collection.indexes(), Subject.collection.indexes(), TeacherAssignment.collection.indexes(), Student.collection.indexes(), Enrollment.collection.indexes(), User.collection.indexes(), AuthToken.collection.indexes(), AuthSession.collection.indexes(),
    ]);
    if (!hasIndex(sessions, { schoolId: 1, nameKey: 1 }, true) || !hasIndex(classes, { schoolId: 1, sessionId: 1, gradeKey: 1, sectionKey: 1 }, true) || !hasIndex(subjects, { schoolId: 1, nameKey: 1 }, true) || !hasIndex(assignments, { schoolId: 1, sessionId: 1, classId: 1, teacherId: 1, kind: 1, subjectId: 1 }, true) || !hasIndex(students, { schoolId: 1, admissionKey: 1 }, true) || !hasIndex(enrollments, { schoolId: 1, studentId: 1, sessionId: 1 }, true) || !hasIndex(enrollments, { schoolId: 1, studentId: 1, sessionId: 1, startDate: 1 }, true) || !hasIndex(users, { emailKey: 1 }, true) || !hasIndex(tokens, { tokenDigest: 1 }, true) || !hasIndex(authSessions, { userId: 1, revokedAt: 1, expiresAt: 1 })) throw failure();
  } catch (error) { if (error?.code === 'SERVICE_UNAVAILABLE') throw error; throw failure(); }
}
async function audit(session, { actorId, schoolId, action, entityType, entityId }) {
  await AuditEvent.create([{ actorId, schoolId, action, entityType, entityId }], { session });
}
async function activeSession(schoolId, sessionId, dbSession) {
  return AcademicSession.findOne({ _id: sessionId, schoolId, status: 'ACTIVE' }).session(dbSession).lean();
}
async function classForSession(schoolId, sessionId, classId, dbSession) {
  return AcademicClass.findOne({ _id: classId, schoolId, sessionId, status: 'ACTIVE' }).session(dbSession).lean();
}
async function validateSubjects(schoolId, subjectIds, dbSession) {
  if (!subjectIds.length) return true;
  if (new Set(subjectIds.map(String)).size !== subjectIds.length) return false;
  return (await Subject.countDocuments({ _id: { $in: subjectIds }, schoolId, status: 'ACTIVE' }).session(dbSession)) === subjectIds.length;
}
function intervalOverlaps(startA, endA, startB, endB) { return startA < (endB || '9999-12-31') && startB < (endA || '9999-12-31'); }

export const adminRepository = {
  async dashboard(schoolId) {
    const [session, studentStates, teacherStates, recentActivity] = await Promise.all([
      AcademicSession.findOne({ schoolId, status: 'ACTIVE' }, { name: 1, startDate: 1, endDateExclusive: 1 }).lean(),
      Student.aggregate([{ $match: { schoolId: new mongoose.Types.ObjectId(schoolId) } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
      User.aggregate([{ $match: { schoolId: new mongoose.Types.ObjectId(schoolId), role: 'TEACHER' } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
      AuditEvent.find({ schoolId, action: { $in: ['SESSION_CREATED', 'SESSION_STATUS_CHANGED', 'CLASS_CREATED', 'CLASS_UPDATED', 'SUBJECT_CREATED', 'SUBJECT_UPDATED', 'ACCOUNT_CREATED', 'ACCOUNT_STATUS_CHANGED', 'ASSIGNMENT_CREATED', 'ASSIGNMENT_ENDED', 'STUDENT_CREATED', 'STUDENT_UPDATED', 'ENROLLMENT_CREATED', 'ENROLLMENT_TRANSFERRED'] } }, { action: 1, entityType: 1, entityId: 1, occurredAt: 1, actorId: 1 }).sort({ occurredAt: -1, _id: -1 }).limit(10).lean(),
    ]);
    const classes = session ? await AcademicClass.countDocuments({ schoolId, sessionId: session._id, status: 'ACTIVE' }) : 0;
    const today = new Date().toISOString().slice(0, 10);
    const attendance = session ? await attendanceRepository.summary({ schoolId, filters: { sessionId: session._id, fromDate: today, toDate: today } }) : { present: 0, absent: 0, marked: 0, missing: 0, attendanceRate: null, registers: 0 };
    const count = (items, status) => items.find((item) => item._id === status)?.count ?? 0;
    return { activeSession: session, students: { ACTIVE: count(studentStates, 'ACTIVE'), INACTIVE: count(studentStates, 'INACTIVE'), total: studentStates.reduce((sum, item) => sum + item.count, 0) }, teachers: { INVITED: count(teacherStates, 'INVITED'), ACTIVE: count(teacherStates, 'ACTIVE'), DISABLED: count(teacherStates, 'DISABLED'), total: teacherStates.reduce((sum, item) => sum + item.count, 0) }, classes: { ACTIVE: classes }, attendance, recentActivity };
  },
  async listSessions(schoolId, { page, limit, search, status }) {
    const filter = { schoolId, ...(status ? { status } : {}) }; if (search) filter.name = regex(search);
    const [items, total] = await Promise.all([AcademicSession.find(filter).sort({ startDate: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(), AcademicSession.countDocuments(filter)]);
    return { items, total, page, limit };
  },
  async createSession({ schoolId, actorId, data }) {
    await requireIndexes();
    return transaction(async (session) => { const [created] = await AcademicSession.create([{ schoolId, ...data, nameKey: key(data.name), status: 'PLANNED' }], { session }); await audit(session, { actorId, schoolId, action: 'SESSION_CREATED', entityType: 'ACADEMIC_SESSION', entityId: created._id }); return created.toObject(); });
  },
  async updateSession({ schoolId, id, actorId, data }) {
    return transaction(async (session) => {
      const update = { ...data }; if (data.name) update.nameKey = key(data.name);
      const changed = await AcademicSession.findOneAndUpdate({ _id: id, schoolId, status: 'PLANNED' }, { $set: update }, { new: true, runValidators: true, session }).lean();
      if (changed) await audit(session, { actorId, schoolId, action: 'SESSION_UPDATED', entityType: 'ACADEMIC_SESSION', entityId: changed._id }); return changed;
    });
  },
  async setSessionStatus({ schoolId, id, actorId, status }) {
    await requireIndexes();
    return transaction(async (session) => {
      const expected = status === 'ACTIVE' ? 'PLANNED' : 'ACTIVE';
      const changed = await AcademicSession.findOneAndUpdate({ _id: id, schoolId, status: expected }, { $set: { status } }, { new: true, session, runValidators: true }).lean();
      if (changed) await audit(session, { actorId, schoolId, action: 'SESSION_STATUS_CHANGED', entityType: 'ACADEMIC_SESSION', entityId: changed._id }); return changed;
    });
  },
  async listSubjects(schoolId, { page, limit, search, status }) {
    const filter = { schoolId, ...(status ? { status } : {}) }; if (search) filter.name = regex(search);
    const [items, total] = await Promise.all([Subject.find(filter).sort({ name: 1, _id: 1 }).skip((page - 1) * limit).limit(limit).lean(), Subject.countDocuments(filter)]); return { items, total, page, limit };
  },
  async createSubject({ schoolId, actorId, data }) {
    await requireIndexes(); return transaction(async (session) => { const [subject] = await Subject.create([{ schoolId, name: data.name, nameKey: key(data.name), ...(data.code ? { code: data.code, codeKey: key(data.code) } : {}), status: 'ACTIVE' }], { session }); await audit(session, { actorId, schoolId, action: 'SUBJECT_CREATED', entityType: 'SUBJECT', entityId: subject._id }); return subject.toObject(); });
  },
  async updateSubject({ schoolId, id, actorId, data }) {
    return transaction(async (session) => { const update = { ...data }; const unset = {}; if (data.name) update.nameKey = key(data.name); if (Object.hasOwn(data, 'code')) { if (data.code) update.codeKey = key(data.code); else { delete update.code; unset.code = 1; unset.codeKey = 1; } } const operation = { $set: update, ...(Object.keys(unset).length ? { $unset: unset } : {}) }; const subject = await Subject.findOneAndUpdate({ _id: id, schoolId }, operation, { new: true, session, runValidators: true }).lean(); if (subject) await audit(session, { actorId, schoolId, action: 'SUBJECT_UPDATED', entityType: 'SUBJECT', entityId: subject._id }); return subject; });
  },
  async listClasses(schoolId, { page, limit, search, sessionId, status }) {
    const filter = { schoolId, ...(sessionId ? { sessionId } : {}), ...(status ? { status } : {}) }; if (search) filter.$or = [{ grade: regex(search) }, { section: regex(search) }];
    const [items, total] = await Promise.all([AcademicClass.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(), AcademicClass.countDocuments(filter)]); return { items, total, page, limit };
  },
  async createClass({ schoolId, actorId, data }) {
    await requireIndexes(); return transaction(async (session) => { const academicSession = await AcademicSession.findOne({ _id: data.sessionId, schoolId, status: { $in: ['PLANNED', 'ACTIVE'] } }).session(session).lean(); if (!academicSession || !(await validateSubjects(schoolId, data.subjectIds, session))) return null; const [created] = await AcademicClass.create([{ schoolId, ...data, gradeKey: key(data.grade), sectionKey: key(data.section), status: 'ACTIVE' }], { session }); await audit(session, { actorId, schoolId, action: 'CLASS_CREATED', entityType: 'CLASS', entityId: created._id }); return created.toObject(); });
  },
  async updateClass({ schoolId, id, actorId, data }) {
    return transaction(async (session) => { if (data.subjectIds && !(await validateSubjects(schoolId, data.subjectIds, session))) return null; const update = { ...data }; if (data.grade) update.gradeKey = key(data.grade); if (Object.hasOwn(data, 'section')) update.sectionKey = key(data.section); const updated = await AcademicClass.findOneAndUpdate({ _id: id, schoolId }, { $set: update }, { new: true, session, runValidators: true }).lean(); if (updated) await audit(session, { actorId, schoolId, action: 'CLASS_UPDATED', entityType: 'CLASS', entityId: updated._id }); return updated; });
  },
  async listTeachers(schoolId, { page, limit, search, status }) {
    const filter = { schoolId, role: 'TEACHER', ...(status ? { status } : {}) }; if (search) filter.$or = [{ name: regex(search) }, { email: regex(search) }]; const [items, total] = await Promise.all([User.find(filter, { passwordHash: 0, authVersion: 0 }).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(), User.countDocuments(filter)]); return { items: items.map(publicUser), total, page, limit };
  },
  async teacher(schoolId, id) { const teacher = await User.findOne({ _id: id, schoolId, role: 'TEACHER' }, { passwordHash: 0, authVersion: 0 }).lean(); return teacher && publicUser(teacher); },
  async createTeacher({ schoolId, actorId, data, activationTokenDigest, activationExpiresAt }) {
    await requireIndexes(); return transaction(async (session) => { const [teacher] = await User.create([{ schoolId, role: 'TEACHER', name: data.name, email: data.email, status: 'INVITED', createdBy: actorId }], { session }); await AuthToken.create([{ userId: teacher._id, schoolId, purpose: 'ACTIVATION', tokenDigest: activationTokenDigest, expiresAt: activationExpiresAt }], { session }); await audit(session, { actorId, schoolId, action: 'ACCOUNT_CREATED', entityType: 'USER', entityId: teacher._id }); await audit(session, { actorId, schoolId, action: 'ACTIVATION_ISSUED', entityType: 'USER', entityId: teacher._id }); return publicUser(teacher.toObject()); });
  },
  async updateTeacher({ schoolId, id, actorId, data }) {
    await requireIndexes(); return transaction(async (session) => { const update = { ...data }; if (data.email) update.emailKey = normalizeEmail(data.email); const teacher = await User.findOneAndUpdate({ _id: id, schoolId, role: 'TEACHER' }, { $set: update, $inc: { authVersion: 1 } }, { new: true, session, runValidators: true }).lean(); if (!teacher) return null; const now = new Date(); await AuthSession.updateMany({ userId: teacher._id, revokedAt: null }, { $set: { revokedAt: now, revokedReason: 'PERMISSION_CHANGED' } }, { session }); await audit(session, { actorId, schoolId, action: 'ACCOUNT_UPDATED', entityType: 'USER', entityId: teacher._id }); return publicUser(teacher); });
  },
  async reissueTeacherActivation({ schoolId, id, actorId, activationTokenDigest, activationExpiresAt }) {
    await requireIndexes(); return transaction(async (session) => { const teacher = await User.findOne({ _id: id, schoolId, role: 'TEACHER', status: 'INVITED' }).session(session).lean(); if (!teacher) return null; const now = new Date(); await AuthToken.updateMany({ userId: teacher._id, purpose: 'ACTIVATION', consumedAt: null, revokedAt: null }, { $set: { revokedAt: now } }, { session }); await AuthToken.create([{ userId: teacher._id, schoolId, purpose: 'ACTIVATION', tokenDigest: activationTokenDigest, expiresAt: activationExpiresAt }], { session }); await audit(session, { actorId, schoolId, action: 'ACTIVATION_REISSUED', entityType: 'USER', entityId: teacher._id }); return publicUser(teacher); });
  },
  async setTeacherStatus({ schoolId, id, actorId, status }) {
    await requireIndexes(); return transaction(async (session) => { const teacher = await User.findOne({ _id: id, schoolId, role: 'TEACHER' }).select('+passwordHash').session(session).lean(); if (!teacher || teacher.status === status) return null; const canActivate = status === 'ACTIVE' && teacher.status === 'DISABLED' && Boolean(teacher.passwordHash); const canInvite = status === 'INVITED' && teacher.status === 'DISABLED' && !teacher.passwordHash; const canDisable = status === 'DISABLED' && ['INVITED', 'ACTIVE'].includes(teacher.status); if (!canActivate && !canInvite && !canDisable) return null; const now = new Date(); const update = { $set: { status } }; if (canDisable) update.$inc = { authVersion: 1 }; const updated = await User.findByIdAndUpdate(teacher._id, update, { new: true, session, runValidators: true }).lean(); if (canDisable) { await AuthSession.updateMany({ userId: teacher._id, revokedAt: null }, { $set: { revokedAt: now, revokedReason: 'ACCOUNT_DISABLED' } }, { session }); await AuthToken.updateMany({ userId: teacher._id, consumedAt: null, revokedAt: null }, { $set: { revokedAt: now } }, { session }); } await audit(session, { actorId, schoolId, action: 'ACCOUNT_STATUS_CHANGED', entityType: 'USER', entityId: teacher._id }); return publicUser(updated); });
  },
  async listStudents(schoolId, { page, limit, search, status, sessionId, classId }) {
    const filter = { schoolId, ...(status ? { status } : {}) }; if (search) filter.$or = [{ name: regex(search) }, { admissionId: regex(search) }]; let query = Student.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit); if (sessionId || classId) { const ids = await Enrollment.find({ schoolId, status: 'ACTIVE', ...(sessionId ? { sessionId } : {}), ...(classId ? { classId } : {}) }, { studentId: 1 }).lean(); filter._id = { $in: ids.map((row) => row.studentId) }; query = Student.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit); } const [items, total] = await Promise.all([query.lean(), Student.countDocuments(filter)]); return { items, total, page, limit };
  },
  async studentDetail(schoolId, id) { const student = await Student.findOne({ _id: id, schoolId }).lean(); if (!student) return null; const enrollments = await Enrollment.find({ schoolId, studentId: id }).sort({ startDate: -1, _id: -1 }).lean(); return { student, enrollments }; },
  async createStudent({ schoolId, actorId, data }) { await requireIndexes(); return transaction(async (session) => { const [student] = await Student.create([{ schoolId, ...data, admissionKey: key(data.admissionId), status: 'ACTIVE', createdBy: actorId }], { session }); await audit(session, { actorId, schoolId, action: 'STUDENT_CREATED', entityType: 'STUDENT', entityId: student._id }); return student.toObject(); }); },
  async updateStudent({ schoolId, id, actorId, data }) { return transaction(async (session) => { const student = await Student.findOneAndUpdate({ _id: id, schoolId }, { $set: data }, { new: true, session, runValidators: true }).lean(); if (student) await audit(session, { actorId, schoolId, action: 'STUDENT_UPDATED', entityType: 'STUDENT', entityId: student._id }); return student; }); },
  async createEnrollment({ schoolId, actorId, studentId, data }) {
    await requireIndexes(); return transaction(async (session) => { const [student, academicSession, academicClass] = await Promise.all([Student.findOne({ _id: studentId, schoolId, status: 'ACTIVE' }).session(session).lean(), activeSession(schoolId, data.sessionId, session), classForSession(schoolId, data.sessionId, data.classId, session)]); if (!student || !academicSession || !academicClass || data.startDate < academicSession.startDate || data.startDate >= academicSession.endDateExclusive) return null; const history = await Enrollment.find({ schoolId, studentId, sessionId: data.sessionId }).session(session).lean(); if (history.some((row) => intervalOverlaps(data.startDate, null, row.startDate, row.endDateExclusive))) return null; const [enrollment] = await Enrollment.create([{ schoolId, studentId, ...data, ...(data.rollNumber ? { rollKey: rollKey(data.rollNumber) } : {}), status: 'ACTIVE', createdBy: actorId }], { session }); await audit(session, { actorId, schoolId, action: 'ENROLLMENT_CREATED', entityType: 'ENROLLMENT', entityId: enrollment._id }); return enrollment.toObject(); });
  },
  async transferEnrollment({ schoolId, actorId, id, data }) {
    await requireIndexes(); return transaction(async (session) => { const current = await Enrollment.findOne({ _id: id, schoolId, status: 'ACTIVE' }).session(session).lean(); if (!current || data.startDate <= current.startDate) return null; const [academicSession, academicClass] = await Promise.all([activeSession(schoolId, current.sessionId, session), classForSession(schoolId, current.sessionId, data.classId, session)]); if (!academicSession || !academicClass || data.startDate >= academicSession.endDateExclusive) return null; const ended = await Enrollment.updateOne({ _id: current._id, status: 'ACTIVE' }, { $set: { status: 'ENDED', endDateExclusive: data.startDate, ...(data.endReason ? { endReason: data.endReason } : {}) } }, { session, runValidators: true }); if (ended.modifiedCount !== 1) return null; const [created] = await Enrollment.create([{ schoolId, studentId: current.studentId, sessionId: current.sessionId, classId: data.classId, startDate: data.startDate, ...(data.rollNumber ? { rollNumber: data.rollNumber, rollKey: rollKey(data.rollNumber) } : {}), status: 'ACTIVE', createdBy: actorId }], { session }); await audit(session, { actorId, schoolId, action: 'ENROLLMENT_TRANSFERRED', entityType: 'ENROLLMENT', entityId: created._id }); return created.toObject(); });
  },
  async listAssignments(schoolId, { page, limit, sessionId, classId, teacherId, status }) { const filter = { schoolId, ...(sessionId ? { sessionId } : {}), ...(classId ? { classId } : {}), ...(teacherId ? { teacherId } : {}), ...(status ? { status } : {}) }; const [items, total] = await Promise.all([TeacherAssignment.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(), TeacherAssignment.countDocuments(filter)]); return { items, total, page, limit }; },
  async createAssignment({ schoolId, actorId, data }) {
    await requireIndexes(); return transaction(async (session) => { const [teacher, academicSession, academicClass] = await Promise.all([User.findOne({ _id: data.teacherId, schoolId, role: 'TEACHER', status: 'ACTIVE' }).session(session).lean(), activeSession(schoolId, data.sessionId, session), classForSession(schoolId, data.sessionId, data.classId, session)]); if (!teacher || !academicSession || !academicClass || data.startDate < academicSession.startDate || data.startDate >= academicSession.endDateExclusive || (data.kind === 'SUBJECT' && !academicClass.subjectIds.some((id) => String(id) === String(data.subjectId)))) return null; if (data.kind === 'SUBJECT' && !await Subject.exists({ _id: data.subjectId, schoolId, status: 'ACTIVE' }).session(session)) return null; const [assignment] = await TeacherAssignment.create([{ schoolId, ...data, subjectId: data.kind === 'CLASS' ? null : data.subjectId, status: 'ACTIVE', createdBy: actorId }], { session }); await audit(session, { actorId, schoolId, action: 'ASSIGNMENT_CREATED', entityType: 'TEACHER_ASSIGNMENT', entityId: assignment._id }); return assignment.toObject(); });
  },
  async endAssignment({ schoolId, actorId, id, endDateExclusive }) { return transaction(async (session) => { const current = await TeacherAssignment.findOne({ _id: id, schoolId, status: 'ACTIVE' }).session(session).lean(); if (!current || endDateExclusive <= current.startDate) return null; const academicSession = await AcademicSession.findOne({ _id: current.sessionId, schoolId }).session(session).lean(); if (!academicSession || endDateExclusive > academicSession.endDateExclusive) return null; const assignment = await TeacherAssignment.findOneAndUpdate({ _id: id, schoolId, status: 'ACTIVE' }, { $set: { status: 'ENDED', endDateExclusive } }, { new: true, session, runValidators: true }).lean(); if (assignment) await audit(session, { actorId, schoolId, action: 'ASSIGNMENT_ENDED', entityType: 'TEACHER_ASSIGNMENT', entityId: assignment._id }); return assignment; }); },
};
