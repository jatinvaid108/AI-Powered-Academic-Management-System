import mongoose from 'mongoose';
import { School } from '../schools/school.model.js';
import { AcademicSession } from '../academic/academicSession.model.js';
import { AcademicClass } from '../academic/class.model.js';
import { Subject } from '../academic/subject.model.js';
import { Student } from '../students/student.model.js';
import { Enrollment } from '../students/enrollment.model.js';
import { AttendanceRecord } from '../attendance/attendanceRecord.model.js';
import { Examination } from '../examinations/examination.model.js';
import { Mark } from '../examinations/mark.model.js';
import { calculateResult } from '../examinations/resultCalculation.service.js';
import { hasClassTeacherAssignment } from '../academic/teacherAssignment.authorization.js';
import { AuditEvent } from '../audit/auditEvent.model.js';
import { ReportCard } from './reportCard.model.js';
import { AcademicInsight } from '../insights/academicInsight.model.js';

const same = (left, right) => String(left) === String(right);
const conflict = (code) => ({ code });
const transaction = (work) => mongoose.startSession().then(async (session) => { try { let result; await session.withTransaction(async () => { result = await work(session); }); return result; } finally { await session.endSession(); } });
function classConfig(exam, classId) { return exam.classConfigs.find((item) => same(item.classId, classId)) ?? null; }
async function allowed({ schoolId, auth, exam, config }) {
  if (auth.user.role === 'SCHOOL_ADMIN') return true;
  if (auth.user.role !== 'TEACHER' || config.subjects.some((item) => !item.examDate)) return false;
  const permissions = await Promise.all(config.subjects.map((subject) => hasClassTeacherAssignment({ schoolId, teacherId: auth.user._id, sessionId: exam.sessionId, classId: config.classId, dateKey: subject.examDate })));
  return permissions.every(Boolean);
}
async function attendance({ schoolId, sessionId, classId, studentId }) {
  const rows = await AttendanceRecord.aggregate([{ $match: { schoolId: new mongoose.Types.ObjectId(schoolId), sessionId: new mongoose.Types.ObjectId(sessionId), classId: new mongoose.Types.ObjectId(classId), studentId: new mongoose.Types.ObjectId(studentId) } }, { $group: { _id: null, present: { $sum: { $cond: [{ $eq: ['$status', 'PRESENT'] }, 1, 0] } }, marked: { $sum: 1 } } }]);
  const value = rows[0] ?? { present: 0, marked: 0 }; return { present: value.present, marked: value.marked, rate: value.marked ? Number(((value.present / value.marked) * 100).toFixed(2)) : null };
}
async function buildDraft({ schoolId, auth, examId, classId, studentId }) {
  const [school, exam, student, academicClass] = await Promise.all([School.findOne({ _id: schoolId, status: 'ACTIVE' }).lean(), Examination.findOne({ _id: examId, schoolId }).lean(), Student.findOne({ _id: studentId, schoolId }).lean(), AcademicClass.findOne({ _id: classId, schoolId }).lean()]);
  if (!school || !exam || !student || !academicClass || !same(exam.sessionId, academicClass.sessionId)) return null;
  const config = classConfig(exam, classId); if (!config || !await allowed({ schoolId, auth, exam, config })) return conflict('FORBIDDEN');
  const enrollment = await Enrollment.findOne({ schoolId, studentId, sessionId: exam.sessionId, classId }).sort({ startDate: -1 }).lean();
  if (!enrollment) return conflict('INELIGIBLE_STUDENT');
  const [session, subjects, marks, attendanceSummary] = await Promise.all([
    AcademicSession.findOne({ _id: exam.sessionId, schoolId }).lean(),
    Subject.find({ schoolId, _id: { $in: config.subjects.map((item) => item.subjectId) } }, { name: 1 }).lean(),
    Mark.find({ schoolId, examId, classId, studentId, subjectId: { $in: config.subjects.map((item) => item.subjectId) } }).lean(),
    attendance({ schoolId, sessionId: exam.sessionId, classId, studentId }),
  ]);
  if (!session || subjects.length !== config.subjects.length) return conflict('INVALID_ACADEMIC_CONTEXT');
  const subjectNames = new Map(subjects.map((subject) => [String(subject._id), subject.name]));
  const result = calculateResult({ config, marks, studentId });
  const approvedRemark = await AcademicInsight.findOne({ schoolId, sessionId: exam.sessionId, classId, studentId, kind: 'REMARK', status: 'APPROVED' }).sort({ reviewedAt: -1, _id: -1 }).lean();
  return {
    school: { id: String(school._id), name: school.name }, student: { id: String(student._id), name: student.name, admissionId: student.admissionId, rollNumber: enrollment.rollNumber ?? null },
    session: { id: String(session._id), name: session.name }, class: { id: String(academicClass._id), grade: academicClass.grade, section: academicClass.section },
    examination: { id: String(exam._id), name: exam.name, status: exam.status, resultRevision: exam.resultRevision }, enrollmentId: String(enrollment._id),
    subjects: result.subjects.map((subject) => ({ ...subject, subjectName: subjectNames.get(String(subject.subjectId)) ?? 'Unknown subject' })),
    totals: result.totals, complete: result.complete, grade: null, passStatus: null, attendance: attendanceSummary, remark: approvedRemark ? { text: approvedRemark.reviewedText ?? approvedRemark.draftText, reviewedBy: String(approvedRemark.reviewedBy), reviewedAt: approvedRemark.reviewedAt, sourceInsightId: String(approvedRemark._id), source: approvedRemark.source } : null,
  };
}

export const reportCardRepository = {
  draft: buildDraft,
  async classDrafts({ schoolId, auth, examId, classId }) {
    const exam = await Examination.findOne({ _id: examId, schoolId }).lean(); const config = exam && classConfig(exam, classId);
    if (!exam || !config) return null;
    if (!await allowed({ schoolId, auth, exam, config })) return conflict('FORBIDDEN');
    const dateKey = config.subjects.map((subject) => subject.examDate).sort()[0];
    if (!dateKey) return conflict('EXAMINATION_NOT_READY');
    const enrollments = await Enrollment.find({ schoolId, sessionId: exam.sessionId, classId, startDate: { $lte: dateKey }, $or: [{ endDateExclusive: null }, { endDateExclusive: { $gt: dateKey } }] }).sort({ rollKey: 1, _id: 1 }).lean();
    const drafts = [];
    for (const enrollment of enrollments) { const draft = await buildDraft({ schoolId, auth, examId, classId, studentId: enrollment.studentId }); if (draft && !draft.code) drafts.push(draft); }
    return { examination: { id: String(exam._id), name: exam.name, status: exam.status }, items: drafts };
  },
  async list({ schoolId, auth, filters }) {
    const query = { schoolId, ...(filters.sessionId ? { sessionId: filters.sessionId } : {}), ...(filters.examId ? { examId: filters.examId } : {}), ...(filters.classId ? { classId: filters.classId } : {}), ...(filters.studentId ? { studentId: filters.studentId } : {}), ...(filters.status ? { status: filters.status } : {}) };
    let items = await ReportCard.find(query).sort({ issuedAt: -1, _id: -1 }).lean();
    if (auth.user.role === 'TEACHER') { items = (await Promise.all(items.map(async (item) => (await this.authorizeIssued({ schoolId, auth, item })) ? item : null))).filter(Boolean); }
    const total = items.length; return { items: items.slice((filters.page - 1) * filters.limit, filters.page * filters.limit), total, page: filters.page, limit: filters.limit };
  },
  async authorizeIssued({ schoolId, auth, item }) {
    const exam = await Examination.findOne({ _id: item.examId, schoolId }).lean(); const config = exam && classConfig(exam, item.classId);
    return Boolean(config && await allowed({ schoolId, auth, exam, config }));
  },
  async issued({ schoolId, auth, id }) {
    const item = await ReportCard.findOne({ _id: id, schoolId }).lean(); if (!item) return null;
    return await this.authorizeIssued({ schoolId, auth, item }) ? item : conflict('FORBIDDEN');
  },
  async issue({ schoolId: _schoolId, actorId: _actorId, auth, draft }) {
    if (auth.user.role !== 'SCHOOL_ADMIN') return conflict('FORBIDDEN');
    if (draft.examination.status !== 'FINALIZED' || !draft.complete) return conflict('INCOMPLETE_RESULTS');
    // Publication, grade/pass, rounding, amendment and supersession policies are intentionally unresolved.
    // Do not turn a technically complete draft into an official record until the owner approves those policies.
    return conflict('ACADEMIC_POLICY_REQUIRED');
  },
  async recordExport({ schoolId, actorId, reportCardId }) {
    await AuditEvent.create({ schoolId, actorId, action: 'REPORT_CARD_DOWNLOADED', entityType: 'REPORT_CARD', entityId: reportCardId });
  },
  async assertIndexes() { return ReportCard.collection.indexes(); },
  async createIssuedSnapshotForApprovedPolicy() { return transaction(async () => { throw new Error('Academic issuance policy approval is required'); }); },
};
