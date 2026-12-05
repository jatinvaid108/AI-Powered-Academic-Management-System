import mongoose from 'mongoose';
import { AcademicSession } from '../academic/academicSession.model.js';
import { AcademicClass } from '../academic/class.model.js';
import { Subject } from '../academic/subject.model.js';
import { hasClassTeacherAssignment, hasSubjectTeacherAssignment } from '../academic/teacherAssignment.authorization.js';
import { Enrollment } from '../students/enrollment.model.js';
import { Student } from '../students/student.model.js';
import { AuditEvent } from '../audit/auditEvent.model.js';
import { key } from '../admin/admin.validation.js';
import { Examination } from './examination.model.js';
import { Mark } from './mark.model.js';
import { calculateResult } from './resultCalculation.service.js';

const failure = () => Object.assign(new Error('Required database indexes are unavailable'), { status: 503, code: 'SERVICE_UNAVAILABLE' });
const conflict = (code) => ({ code });
const abortVersion = () => Object.assign(new Error('Concurrent mark change'), { code: 'B7_VERSION_CONFLICT' });
const same = (left, right) => String(left) === String(right);
const indexPresent = (indexes, keyValue) => indexes.some((index) => JSON.stringify(index.key) === JSON.stringify(keyValue) && index.unique);
function transaction(work) { return mongoose.startSession().then(async (session) => { try { let result; await session.withTransaction(async () => { result = await work(session); }); return result; } finally { await session.endSession(); } }); }
async function requireIndexes() {
  try {
    const [examinations, marks] = await Promise.all([Examination.collection.indexes(), Mark.collection.indexes()]);
    if (!indexPresent(examinations, { schoolId: 1, sessionId: 1, nameKey: 1 }) || !indexPresent(marks, { schoolId: 1, examId: 1, studentId: 1, subjectId: 1 })) throw failure();
  } catch (error) { if (error?.code === 'SERVICE_UNAVAILABLE') throw error; throw failure(); }
}
function regex(value) { return new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'); }
function classConfig(exam, classId) { return exam.classConfigs.find((config) => same(config.classId, classId)) ?? null; }
function subjectConfig(exam, classId, subjectId) { return classConfig(exam, classId)?.subjects.find((subject) => same(subject.subjectId, subjectId)) ?? null; }
function activeEnrollmentFilter({ schoolId, sessionId, classId, dateKey }) { return { schoolId, sessionId, classId, startDate: { $lte: dateKey }, $or: [{ endDateExclusive: null }, { endDateExclusive: { $gt: dateKey } }] }; }
async function roster({ schoolId, sessionId, classId, dateKey, dbSession }) {
  const enrollments = await Enrollment.find(activeEnrollmentFilter({ schoolId, sessionId, classId, dateKey })).sort({ rollKey: 1, _id: 1 }).session(dbSession).lean();
  const students = await Student.find({ schoolId, _id: { $in: enrollments.map((row) => row.studentId) } }, { name: 1, admissionId: 1, status: 1 }).session(dbSession).lean();
  const studentsById = new Map(students.map((student) => [String(student._id), student]));
  return enrollments.map((enrollment) => ({ enrollment, student: studentsById.get(String(enrollment.studentId)) })).filter((row) => row.student);
}
async function verifyConfigs({ schoolId, sessionId, classConfigs, dbSession }) {
  const session = await AcademicSession.findOne({ _id: sessionId, schoolId, status: { $in: ['PLANNED', 'ACTIVE'] } }).session(dbSession).lean();
  if (!session) return false;
  const classIds = classConfigs.map((config) => config.classId);
  const classes = await AcademicClass.find({ schoolId, sessionId, status: 'ACTIVE', _id: { $in: classIds } }).session(dbSession).lean();
  if (classes.length !== classConfigs.length) return false;
  const byClass = new Map(classes.map((academicClass) => [String(academicClass._id), academicClass]));
  const subjectIds = [...new Set(classConfigs.flatMap((config) => config.subjects.map((subject) => String(subject.subjectId))))];
  const subjects = await Subject.find({ schoolId, status: 'ACTIVE', _id: { $in: subjectIds } }).session(dbSession).lean();
  if (subjects.length !== subjectIds.length) return false;
  return classConfigs.every((config) => {
    const academicClass = byClass.get(String(config.classId));
    return academicClass && config.subjects.every((subject) => academicClass.subjectIds.some((id) => same(id, subject.subjectId)) && (!subject.examDate || (subject.examDate >= session.startDate && subject.examDate < session.endDateExclusive)));
  });
}
async function teacherPermission({ auth, exam, classId, subjectId, fullResults = false }) {
  if (auth.user.role === 'SCHOOL_ADMIN') return { classTeacher: true };
  if (auth.user.role !== 'TEACHER') return null;
  const config = subjectConfig(exam, classId, subjectId);
  if (!config?.examDate) return null;
  const common = { schoolId: auth.user.schoolId, teacherId: auth.user._id, sessionId: exam.sessionId, classId, dateKey: config.examDate };
  if (await hasClassTeacherAssignment(common)) return { classTeacher: true };
  if (!fullResults && await hasSubjectTeacherAssignment({ ...common, subjectId })) return { classTeacher: false };
  return null;
}
async function fullClassTeacherPermission({ auth, exam, config }) {
  if (auth.user.role === 'SCHOOL_ADMIN') return true;
  if (auth.user.role !== 'TEACHER' || config.subjects.some((subject) => !subject.examDate)) return false;
  return Boolean(await Promise.all(config.subjects.map((subject) => hasClassTeacherAssignment({ schoolId: auth.user.schoolId, teacherId: auth.user._id, sessionId: exam.sessionId, classId: config.classId, dateKey: subject.examDate }))).then((values) => values.every(Boolean)));
}
async function resultRows({ schoolId, exam, config, subjects, studentId, restricted }) {
  const rosters = new Map();
  for (const subject of subjects) rosters.set(String(subject.subjectId), await roster({ schoolId, sessionId: exam.sessionId, classId: config.classId, dateKey: subject.examDate }));
  const students = new Map();
  for (const subject of subjects) for (const row of rosters.get(String(subject.subjectId))) {
    const current = students.get(String(row.student._id)) ?? { student: row.student, enrollment: row.enrollment, applicableSubjectIds: new Set(), enrollmentsBySubject: {} };
    current.applicableSubjectIds.add(String(subject.subjectId)); current.enrollmentsBySubject[String(subject.subjectId)] = row.enrollment; students.set(String(row.student._id), current);
  }
  const marks = await Mark.find({ schoolId, examId: exam._id, classId: config.classId, subjectId: { $in: subjects.map((subject) => subject.subjectId) }, ...(studentId ? { studentId } : {}) }).lean();
  return [...students.values()].filter((row) => !studentId || same(row.student._id, studentId)).map((row) => {
    const applicableSubjects = subjects.filter((subject) => row.applicableSubjectIds.has(String(subject.subjectId)));
    if (restricted) return { student: row.student, enrollment: row.enrollment, enrollmentsBySubject: row.enrollmentsBySubject, subjects: applicableSubjects.map((subject) => { const mark = marks.find((entry) => same(entry.studentId, row.student._id) && same(entry.subjectId, subject.subjectId)); return { subjectId: subject.subjectId, score: mark?.score ?? null, absence: Boolean(mark?.absence), maxMarks: subject.maxMarks, status: mark?.status ?? 'MISSING' }; }), totals: null, grade: null, passStatus: null };
    return { student: row.student, enrollment: row.enrollment, enrollmentsBySubject: row.enrollmentsBySubject, ...calculateResult({ config: { subjects: applicableSubjects }, marks, studentId: row.student._id }) };
  });
}
function redactForTeacher(exam, allowed) {
  if (!allowed || allowed.classTeacher) return exam;
  const config = classConfig(exam, allowed.classId);
  return { ...exam, classConfigs: config ? [{ ...config, subjects: config.subjects.filter((subject) => same(subject.subjectId, allowed.subjectId)) }] : [] };
}
export const examinationRepository = {
  async create({ schoolId, actorId, data }) {
    await requireIndexes();
    return transaction(async (dbSession) => {
      if (!await verifyConfigs({ schoolId, sessionId: data.sessionId, classConfigs: data.classConfigs, dbSession })) return conflict('INVALID_ACADEMIC_CONTEXT');
      try {
        const [exam] = await Examination.create([{ schoolId, sessionId: data.sessionId, name: data.name, nameKey: key(data.name), classConfigs: data.classConfigs, createdBy: actorId }], { session: dbSession });
        await AuditEvent.create([{ schoolId, actorId, action: 'EXAMINATION_CREATED', entityType: 'EXAMINATION', entityId: exam._id }], { session: dbSession });
        return exam.toObject();
      } catch (error) { if (error?.code === 11000) return conflict('DUPLICATE_EXAMINATION'); throw error; }
    });
  },
  async list({ schoolId, auth, filters }) {
    const filter = { schoolId, ...(filters.sessionId ? { sessionId: filters.sessionId } : {}), ...(filters.status ? { status: filters.status } : {}), ...(filters.search ? { name: regex(filters.search) } : {}) };
    if (filters.classId) filter['classConfigs.classId'] = filters.classId;
    const exams = await Examination.find(filter).sort({ createdAt: -1, _id: -1 }).lean();
    let visible = exams;
    if (auth.user.role === 'TEACHER') {
      visible = [];
      for (const exam of exams) {
        for (const config of exam.classConfigs) for (const subject of config.subjects) {
          const permission = await teacherPermission({ auth, exam, classId: config.classId, subjectId: subject.subjectId });
          if (permission) { visible.push(redactForTeacher(exam, { ...permission, classId: config.classId, subjectId: subject.subjectId })); break; }
        }
        if (visible.length && visible[visible.length - 1]._id === exam._id) break;
      }
    }
    const start = (filters.page - 1) * filters.limit;
    return { items: visible.slice(start, start + filters.limit), total: visible.length, page: filters.page, limit: filters.limit };
  },
  async view({ schoolId, auth, examId, classId, subjectId }) {
    const exam = await Examination.findOne({ _id: examId, schoolId }).lean();
    if (!exam) return null;
    if (auth.user.role === 'SCHOOL_ADMIN') return exam;
    if (!classId || !subjectId) return conflict('FORBIDDEN');
    const permission = await teacherPermission({ auth, exam, classId, subjectId });
    return permission ? redactForTeacher(exam, { ...permission, classId, subjectId }) : conflict('FORBIDDEN');
  },
  async update({ schoolId, actorId, examId, data }) {
    await requireIndexes();
    return transaction(async (dbSession) => {
      const exam = await Examination.findOne({ _id: examId, schoolId }).session(dbSession).lean();
      if (!exam) return null;
      if (exam.status !== 'DRAFT' || exam.version !== data.expectedVersion) return conflict('VERSION_CONFLICT');
      if (data.classConfigs && await Mark.exists({ schoolId, examId }).session(dbSession)) return conflict('EXAMINATION_HAS_MARKS');
      if (data.classConfigs && !await verifyConfigs({ schoolId, sessionId: exam.sessionId, classConfigs: data.classConfigs, dbSession })) return conflict('INVALID_ACADEMIC_CONTEXT');
      const updated = await Examination.findOneAndUpdate({ _id: examId, schoolId, status: 'DRAFT', version: data.expectedVersion }, { $set: { ...(data.name ? { name: data.name, nameKey: key(data.name) } : {}), ...(data.classConfigs ? { classConfigs: data.classConfigs } : {}) }, $inc: { version: 1 } }, { new: true, session: dbSession, runValidators: true }).lean();
      if (!updated) return conflict('VERSION_CONFLICT');
      await AuditEvent.create([{ schoolId, actorId, action: 'EXAMINATION_UPDATED', entityType: 'EXAMINATION', entityId: examId }], { session: dbSession });
      return updated;
    });
  },
  async transition({ schoolId, actorId, examId, data }) {
    await requireIndexes();
    return transaction(async (dbSession) => {
      const exam = await Examination.findOne({ _id: examId, schoolId }).session(dbSession).lean();
      if (!exam) return null;
      const valid = (exam.status === 'DRAFT' && data.status === 'OPEN') || (exam.status === 'OPEN' && data.status === 'REVIEW') || (exam.status === 'REVIEW' && data.status === 'FINALIZED') || (exam.status === 'FINALIZED' && data.status === 'REVIEW' && Boolean(data.reason));
      if (!valid || exam.version !== data.expectedVersion) return conflict('INVALID_TRANSITION');
      if (data.status === 'OPEN') {
        const session = await AcademicSession.findOne({ _id: exam.sessionId, schoolId, status: 'ACTIVE' }).session(dbSession).lean();
        if (!session || exam.classConfigs.some((config) => config.subjects.some((subject) => !subject.examDate))) return conflict('EXAMINATION_NOT_READY');
      }
      if (data.status === 'FINALIZED') {
        const completeness = await examinationRepository.completeness({ schoolId, exam, dbSession });
        if (!completeness.complete) return { code: 'INCOMPLETE_RESULTS', completeness };
      }
      const set = data.status === 'FINALIZED' ? { status: data.status, finalizedBy: actorId, finalizedAt: new Date() } : { status: data.status, ...(exam.status === 'FINALIZED' ? { finalizedBy: null, finalizedAt: null } : {}) };
      const updated = await Examination.findOneAndUpdate({ _id: examId, schoolId, status: exam.status, version: data.expectedVersion }, { $set: set, $inc: { version: 1, ...(data.status === 'FINALIZED' ? { resultRevision: 1 } : {}) } }, { new: true, session: dbSession, runValidators: true }).lean();
      if (!updated) return conflict('VERSION_CONFLICT');
      await AuditEvent.create([{ schoolId, actorId, action: data.status === 'FINALIZED' ? 'EXAMINATION_FINALIZED' : 'EXAMINATION_STATUS_CHANGED', entityType: 'EXAMINATION', entityId: examId, reason: data.reason }], { session: dbSession });
      return updated;
    });
  },
  async reopen({ schoolId, actorId, examId, data }) {
    await requireIndexes();
    return transaction(async (dbSession) => {
      const updated = await Examination.findOneAndUpdate({ _id: examId, schoolId, status: 'REVIEW', version: data.expectedVersion }, { $set: { status: 'OPEN' }, $inc: { version: 1 } }, { new: true, session: dbSession }).lean();
      if (!updated) return conflict('INVALID_TRANSITION');
      await AuditEvent.create([{ schoolId, actorId, action: 'EXAMINATION_REOPENED', entityType: 'EXAMINATION', entityId: examId, reason: data.reason }], { session: dbSession });
      return updated;
    });
  },
  async subjectRoster({ schoolId, auth, examId, sessionId, classId, subjectId }) {
    const exam = await Examination.findOne({ _id: examId, schoolId, sessionId }).lean(); const config = exam && classConfig(exam, classId); const subject = exam && subjectConfig(exam, classId, subjectId);
    if (!exam || !config || !subject) return null;
    if (!subject.examDate) return conflict('EXAMINATION_NOT_READY');
    const permission = await teacherPermission({ auth, exam, classId, subjectId }); if (!permission) return conflict('FORBIDDEN');
    const students = await roster({ schoolId, sessionId, classId, dateKey: subject.examDate });
    const marks = await Mark.find({ schoolId, examId, classId, subjectId }).lean(); const marksByStudent = new Map(marks.map((mark) => [String(mark.studentId), mark]));
    return { examination: exam, classConfig: config, subjectConfig: subject, roster: students.map((item) => ({ ...item, mark: marksByStudent.get(String(item.student._id)) ?? null })) };
  },
  async saveMarks({ schoolId, actorId, auth, examId, data }) {
    await requireIndexes();
    try { return await transaction(async (dbSession) => {
      const exam = await Examination.findOne({ _id: examId, schoolId, sessionId: data.sessionId, status: 'OPEN' }).session(dbSession).lean(); const subject = exam && subjectConfig(exam, data.classId, data.subjectId);
      if (!exam || !subject) return null;
      if (!subject.examDate) return conflict('EXAMINATION_NOT_READY');
      const permission = await teacherPermission({ auth, exam, classId: data.classId, subjectId: data.subjectId }); if (!permission) return conflict('FORBIDDEN');
      const eligible = await roster({ schoolId, sessionId: data.sessionId, classId: data.classId, dateKey: subject.examDate, dbSession }); const enrollmentByStudent = new Map(eligible.map((item) => [String(item.student._id), item.enrollment]));
      if (data.marks.some((entry) => !enrollmentByStudent.has(String(entry.studentId)))) return conflict('INELIGIBLE_STUDENT');
      if (data.marks.some((entry) => entry.score > subject.maxMarks)) return conflict('INVALID_MARK');
      const existing = await Mark.find({ schoolId, examId, classId: data.classId, subjectId: data.subjectId, studentId: { $in: data.marks.map((entry) => entry.studentId) } }).session(dbSession).lean(); const existingByStudent = new Map(existing.map((mark) => [String(mark.studentId), mark]));
      if (data.marks.some((entry) => { const mark = existingByStudent.get(String(entry.studentId)); return mark ? mark.version !== entry.expectedVersion : entry.expectedVersion !== 0; })) return conflict('VERSION_CONFLICT');
      const gate = await Examination.findOneAndUpdate({ _id: examId, schoolId, status: 'OPEN', version: exam.version }, { $inc: { version: 1 } }, { new: true, session: dbSession }).lean(); if (!gate) return conflict('VERSION_CONFLICT');
      const saved = [];
      for (const entry of data.marks) {
        const current = existingByStudent.get(String(entry.studentId)); const enrollment = enrollmentByStudent.get(String(entry.studentId));
        let mark;
        if (current) mark = await Mark.findOneAndUpdate({ _id: current._id, schoolId, version: current.version }, { $set: { score: entry.score, absence: entry.absent, status: entry.submit ? 'SUBMITTED' : 'DRAFT', updatedBy: actorId }, $inc: { version: 1 } }, { new: true, session: dbSession, runValidators: true }).lean();
        else { const [created] = await Mark.create([{ schoolId, sessionId: data.sessionId, classId: data.classId, examId, studentId: entry.studentId, enrollmentId: enrollment._id, subjectId: data.subjectId, score: entry.score, absence: entry.absent, maxMarksAtEntry: subject.maxMarks, status: entry.submit ? 'SUBMITTED' : 'DRAFT', enteredBy: actorId, updatedBy: actorId }], { session: dbSession }); mark = created.toObject(); }
        if (!mark) throw abortVersion(); saved.push(mark);
        await AuditEvent.create([{ schoolId, actorId, action: current ? 'MARK_UPDATED' : 'MARK_ENTERED', entityType: 'MARK', entityId: mark._id }], { session: dbSession });
      }
      return { examinationVersion: gate.version, marks: saved };
    }); } catch (error) { if (error?.code === 'B7_VERSION_CONFLICT') return conflict('VERSION_CONFLICT'); throw error; }
  },
  async correctMark({ schoolId, actorId, examId, markId, data }) {
    await requireIndexes();
    try { return await transaction(async (dbSession) => {
      const mark = await Mark.findOne({ _id: markId, schoolId, examId, version: data.expectedVersion }).session(dbSession).lean(); const exam = mark && await Examination.findOne({ _id: examId, schoolId, status: { $in: ['OPEN', 'REVIEW'] } }).session(dbSession).lean(); const subject = exam && subjectConfig(exam, mark.classId, mark.subjectId);
      if (!mark || !exam || !subject) return conflict('VERSION_CONFLICT'); if (data.score > subject.maxMarks) return conflict('INVALID_MARK');
      const gate = await Examination.findOneAndUpdate({ _id: examId, schoolId, status: exam.status, version: exam.version }, { $inc: { version: 1 } }, { new: true, session: dbSession }).lean(); if (!gate) return conflict('VERSION_CONFLICT');
      const updated = await Mark.findOneAndUpdate({ _id: markId, schoolId, version: mark.version }, { $set: { score: data.score, absence: data.absent, status: data.submit ? 'SUBMITTED' : 'DRAFT', updatedBy: actorId }, $inc: { version: 1 } }, { new: true, session: dbSession, runValidators: true }).lean(); if (!updated) throw abortVersion();
      await AuditEvent.create([{ schoolId, actorId, action: 'MARK_CORRECTED', entityType: 'MARK', entityId: markId, reason: data.reason }], { session: dbSession });
      return updated;
    }); } catch (error) { if (error?.code === 'B7_VERSION_CONFLICT') return conflict('VERSION_CONFLICT'); throw error; }
  },
  async completeness({ schoolId, exam, dbSession }) {
    const missing = [];
    for (const config of exam.classConfigs) for (const subject of config.subjects) {
      if (!subject.examDate) { missing.push({ classId: config.classId, subjectId: subject.subjectId, reason: 'EXAM_DATE_REQUIRED' }); continue; }
      const eligible = await roster({ schoolId, sessionId: exam.sessionId, classId: config.classId, dateKey: subject.examDate, dbSession });
      const marks = await Mark.find({ schoolId, examId: exam._id, classId: config.classId, subjectId: subject.subjectId, status: 'SUBMITTED' }, { studentId: 1 }).session(dbSession).lean(); const entered = new Set(marks.map((mark) => String(mark.studentId)));
      for (const row of eligible) if (!entered.has(String(row.student._id))) missing.push({ classId: config.classId, subjectId: subject.subjectId, studentId: row.student._id, reason: 'MARK_MISSING' });
    }
    return { complete: missing.length === 0, missing };
  },
  async results({ schoolId, auth, examId, filters }) {
    const exam = await Examination.findOne({ _id: examId, schoolId, ...(filters.sessionId ? { sessionId: filters.sessionId } : {}) }).lean(); if (!exam) return null;
    const configs = filters.classId ? exam.classConfigs.filter((config) => same(config.classId, filters.classId)) : exam.classConfigs;
    const items = [];
    for (const config of configs) {
      if (config.subjects.some((subject) => !subject.examDate)) { items.push({ classId: config.classId, configurationIncomplete: true, results: [] }); continue; }
      const fullAccess = await fullClassTeacherPermission({ auth, exam, config });
      if (!fullAccess) {
        if (auth.user.role !== 'TEACHER') return conflict('FORBIDDEN');
        const subjects = [];
        for (const subject of config.subjects) if (await teacherPermission({ auth, exam, classId: config.classId, subjectId: subject.subjectId })) subjects.push(subject);
        if (!subjects.length) continue;
        items.push({ classId: config.classId, restricted: true, results: await resultRows({ schoolId, exam, config, subjects, studentId: filters.studentId, restricted: true }) });
        continue;
      }
      items.push({ classId: config.classId, restricted: false, results: await resultRows({ schoolId, exam, config, subjects: config.subjects, studentId: filters.studentId, restricted: false }) });
    }
    const rows = items.flatMap((item) => item.results);
    return { examination: exam, items, summary: { classes: items.length, students: rows.length, complete: rows.filter((row) => row.complete).length, incomplete: rows.filter((row) => row.complete === false).length, restricted: items.some((item) => item.restricted) } };
  },
};
