import mongoose from 'mongoose';
import { AcademicSession } from '../academic/academicSession.model.js';
import { AcademicClass } from '../academic/class.model.js';
import { Enrollment } from '../students/enrollment.model.js';
import { Student } from '../students/student.model.js';
import { AuditEvent } from '../audit/auditEvent.model.js';
import { AttendanceRegister } from './attendanceRegister.model.js';
import { AttendanceRecord } from './attendanceRecord.model.js';

const todayKey = () => new Date().toISOString().slice(0, 10);
const failure = () => Object.assign(new Error('Required database indexes are unavailable'), { status: 503, code: 'SERVICE_UNAVAILABLE' });
const same = (left, right) => String(left) === String(right);
function transaction(work) { return mongoose.startSession().then(async (session) => { try { let result; await session.withTransaction(async () => { result = await work(session); }); return result; } finally { await session.endSession(); } }); }
function indexPresent(indexes, key) { return indexes.some((index) => JSON.stringify(index.key) === JSON.stringify(key) && index.unique); }
async function requireIndexes() {
  try {
    const [registers, records] = await Promise.all([AttendanceRegister.collection.indexes(), AttendanceRecord.collection.indexes()]);
    if (!indexPresent(registers, { schoolId: 1, sessionId: 1, classId: 1, dateKey: 1 }) || !indexPresent(records, { schoolId: 1, registerId: 1, studentId: 1 }) || !indexPresent(records, { schoolId: 1, sessionId: 1, studentId: 1, dateKey: 1 })) throw failure();
  } catch (error) { if (error?.code === 'SERVICE_UNAVAILABLE') throw error; throw failure(); }
}
async function validScope({ schoolId, sessionId, classId, dateKey, dbSession }) {
  const [academicSession, academicClass] = await Promise.all([
    AcademicSession.findOne({ _id: sessionId, schoolId, status: 'ACTIVE' }).session(dbSession).lean(),
    AcademicClass.findOne({ _id: classId, schoolId, sessionId, status: 'ACTIVE' }).session(dbSession).lean(),
  ]);
  if (!academicSession || !academicClass || dateKey < academicSession.startDate || dateKey >= academicSession.endDateExclusive || dateKey > todayKey()) return null;
  return { academicSession, academicClass };
}
export async function eligibleRoster({ schoolId, sessionId, classId, dateKey, dbSession }) {
  if (!await validScope({ schoolId, sessionId, classId, dateKey, dbSession })) return null;
  const enrollments = await Enrollment.find({ schoolId, sessionId, classId, startDate: { $lte: dateKey }, $or: [{ endDateExclusive: null }, { endDateExclusive: { $gt: dateKey } }] }).sort({ rollKey: 1, _id: 1 }).session(dbSession).lean();
  const students = await Student.find({ schoolId, _id: { $in: enrollments.map((row) => row.studentId) } }, { admissionId: 1, name: 1, status: 1 }).session(dbSession).lean();
  const byId = new Map(students.map((student) => [String(student._id), student]));
  return enrollments.map((enrollment) => ({ enrollment, student: byId.get(String(enrollment.studentId)) })).filter((item) => item.student);
}
function counts(records, expectedCount = 0) {
  const present = records.filter((record) => record.status === 'PRESENT').length;
  const absent = records.filter((record) => record.status === 'ABSENT').length;
  const marked = present + absent;
  return { present, absent, marked, missing: Math.max(0, expectedCount - marked), attendanceRate: marked ? Number(((present / marked) * 100).toFixed(2)) : null };
}
function validateRosterRecords(roster, entries) {
  const byStudent = new Map(roster.map(({ enrollment, student }) => [String(student._id), enrollment]));
  if (entries.some((entry) => !byStudent.has(String(entry.studentId)))) return null;
  return byStudent;
}
async function registerView(register, roster, dbSession) {
  const records = register ? await AttendanceRecord.find({ schoolId: register.schoolId, registerId: register._id }).sort({ studentId: 1 }).session(dbSession).lean() : [];
  const byStudent = new Map(records.map((record) => [String(record.studentId), record]));
  return { register, roster: roster.map(({ enrollment, student }) => ({ student, enrollment, attendance: byStudent.get(String(student._id)) ?? null })), summary: counts(records, register?.expectedEnrollmentIds?.length || roster.length) };
}

export const attendanceRepository = {
  async roster(input) { const roster = await eligibleRoster(input); if (!roster) return null; const register = await AttendanceRegister.findOne({ schoolId: input.schoolId, sessionId: input.sessionId, classId: input.classId, dateKey: input.dateKey }).lean(); return registerView(register, roster); },
  async save({ schoolId, sessionId, classId, dateKey, actorId, registerId, data }) {
    await requireIndexes();
    return transaction(async (dbSession) => {
      const roster = await eligibleRoster({ schoolId, sessionId, classId, dateKey, dbSession });
      if (!roster) return null;
      const enrollmentByStudent = validateRosterRecords(roster, data.records); if (!enrollmentByStudent) return { code: 'INELIGIBLE_STUDENT' };
      let register = await AttendanceRegister.findOne({ schoolId, sessionId, classId, dateKey }).session(dbSession).lean();
      if (registerId && (!register || !same(register._id, registerId))) return null;
      if (register && (register.status !== 'DRAFT' || register.version !== data.expectedVersion)) return { code: 'VERSION_CONFLICT' };
      if (!register && data.expectedVersion !== 0) return { code: 'VERSION_CONFLICT' };
      if (data.submit && register) {
        const existing = await AttendanceRecord.find({ schoolId, registerId: register._id }, { studentId: 1 }).session(dbSession).lean();
        const markedStudents = new Set([...existing.map((item) => String(item.studentId)), ...data.records.map((item) => String(item.studentId))]);
        if (markedStudents.size !== roster.length) return { code: 'INCOMPLETE_REGISTER' };
      }
      if (data.submit && !register && data.records.length !== roster.length) return { code: 'INCOMPLETE_REGISTER' };
      if (!register) {
        const [created] = await AttendanceRegister.create([{ schoolId, sessionId, classId, dateKey, createdBy: actorId, version: 0 }], { session: dbSession });
        register = created.toObject();
      }
      for (const entry of data.records) {
        const enrollment = enrollmentByStudent.get(String(entry.studentId));
        await AttendanceRecord.findOneAndUpdate({ schoolId, registerId: register._id, studentId: entry.studentId }, { $set: { status: entry.status, updatedBy: actorId }, $setOnInsert: { schoolId, sessionId, classId, registerId: register._id, studentId: entry.studentId, enrollmentId: enrollment._id, dateKey, markedBy: actorId, markedAt: new Date() } }, { upsert: true, new: true, setDefaultsOnInsert: true, session: dbSession, runValidators: true });
      }
      const recorded = await AttendanceRecord.find({ schoolId, registerId: register._id }).session(dbSession).lean();
      const expectedEnrollmentIds = roster.map(({ enrollment }) => enrollment._id);
      if (data.submit && recorded.length !== expectedEnrollmentIds.length) return { code: 'INCOMPLETE_REGISTER' };
      const update = data.submit ? { $set: { status: 'SUBMITTED', expectedEnrollmentIds, submittedBy: actorId, submittedAt: new Date() }, $inc: { version: 1 } } : { $inc: { version: 1 } };
      const updated = await AttendanceRegister.findOneAndUpdate({ _id: register._id, status: 'DRAFT', version: register.version }, update, { new: true, session: dbSession, runValidators: true }).lean();
      if (!updated) return { code: 'VERSION_CONFLICT' };
      await AuditEvent.create([{ actorId, schoolId, action: data.submit ? 'ATTENDANCE_SUBMITTED' : 'ATTENDANCE_DRAFT_SAVED', entityType: 'ATTENDANCE_REGISTER', entityId: updated._id }], { session: dbSession });
      return registerView(updated, roster, dbSession);
    });
  },
  async correct({ schoolId, registerId, actorId, data }) {
    await requireIndexes();
    return transaction(async (dbSession) => {
      const register = await AttendanceRegister.findOne({ _id: registerId, schoolId, status: { $in: ['SUBMITTED', 'LOCKED'] }, version: data.expectedVersion }).session(dbSession).lean();
      if (!register) return { code: 'VERSION_CONFLICT' };
      const roster = await eligibleRoster({ schoolId, sessionId: register.sessionId, classId: register.classId, dateKey: register.dateKey, dbSession });
      if (!roster) return null;
      const existing = await AttendanceRecord.find({ schoolId, registerId, studentId: { $in: data.records.map((entry) => entry.studentId) } }).session(dbSession).lean();
      if (existing.length !== data.records.length) return { code: 'INELIGIBLE_STUDENT' };
      const byStudent = new Map(existing.map((item) => [String(item.studentId), item]));
      const changes = data.records.filter((entry) => byStudent.get(String(entry.studentId)).status !== entry.status).map((entry) => ({ studentId: entry.studentId, beforeStatus: byStudent.get(String(entry.studentId)).status, afterStatus: entry.status }));
      for (const change of changes) await AttendanceRecord.updateOne({ _id: byStudent.get(String(change.studentId))._id, schoolId }, { $set: { status: change.afterStatus, updatedBy: actorId } }, { session: dbSession, runValidators: true });
      const updated = await AttendanceRegister.findOneAndUpdate({ _id: register._id, version: register.version }, { $inc: { version: 1 } }, { new: true, session: dbSession }).lean();
      if (!updated) return { code: 'VERSION_CONFLICT' };
      await AuditEvent.create([{ actorId, schoolId, action: 'ATTENDANCE_CORRECTED', entityType: 'ATTENDANCE_REGISTER', entityId: register._id, reason: data.reason, changes }], { session: dbSession });
      return registerView(updated, roster, dbSession);
    });
  },
  async listRegisters({ schoolId, filters }) {
    const filter = { schoolId, ...(filters.sessionId ? { sessionId: filters.sessionId } : {}), ...(filters.classId ? { classId: filters.classId } : {}), ...(filters.status ? { status: filters.status } : {}), ...(filters.fromDate || filters.toDate ? { dateKey: { ...(filters.fromDate ? { $gte: filters.fromDate } : {}), ...(filters.toDate ? { $lte: filters.toDate } : {}) } } : {}) };
    if (filters.studentId) { const ids = await AttendanceRecord.find({ schoolId, studentId: filters.studentId }, { registerId: 1 }).lean(); filter._id = { $in: ids.map((row) => row.registerId) }; }
    const [items, total] = await Promise.all([AttendanceRegister.find(filter).sort({ dateKey: -1, _id: -1 }).skip((filters.page - 1) * filters.limit).limit(filters.limit).lean(), AttendanceRegister.countDocuments(filter)]);
    return { items, total, page: filters.page, limit: filters.limit };
  },
  async summary({ schoolId, filters }) {
    const registerFilter = { schoolId, status: { $in: ['SUBMITTED', 'LOCKED'] }, ...(filters.sessionId ? { sessionId: filters.sessionId } : {}), ...(filters.classId ? { classId: filters.classId } : {}), ...(filters.fromDate || filters.toDate ? { dateKey: { ...(filters.fromDate ? { $gte: filters.fromDate } : {}), ...(filters.toDate ? { $lte: filters.toDate } : {}) } } : {}) };
    const registers = await AttendanceRegister.find(registerFilter, { _id: 1, expectedEnrollmentIds: 1 }).lean();
    const recordFilter = { schoolId, registerId: { $in: registers.map((row) => row._id) }, ...(filters.studentId ? { studentId: filters.studentId } : {}) };
    const records = await AttendanceRecord.find(recordFilter, { status: 1, registerId: 1 }).lean();
    const expected = filters.studentId ? records.length : registers.reduce((sum, register) => sum + register.expectedEnrollmentIds.length, 0);
    return { ...counts(records, expected), registers: registers.length };
  },
};
