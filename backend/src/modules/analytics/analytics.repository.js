import mongoose from 'mongoose';
import { AttendanceRecord } from '../attendance/attendanceRecord.model.js';
import { AcademicClass } from '../academic/class.model.js';
import { Enrollment } from '../students/enrollment.model.js';
import { Examination } from '../examinations/examination.model.js';
import { Mark } from '../examinations/mark.model.js';
import { Subject } from '../academic/subject.model.js';
import { effectiveAssignmentDateRanges, findClassTeacherAssignments, hasSubjectTeacherAssignment } from '../academic/teacherAssignment.authorization.js';
import { calculateResult } from '../examinations/resultCalculation.service.js';

const same = (a, b) => String(a) === String(b);
const denied = { code: 'FORBIDDEN' };
const objectId = (value) => new mongoose.Types.ObjectId(value);
function classConfig(exam, classId) { return exam.classConfigs.find((item) => same(item.classId, classId)) ?? null; }
async function authorize({ schoolId, auth, sessionId, classId, subjectId, dateKey }) {
  if (auth.user.role === 'SCHOOL_ADMIN') return { classTeacher: true, unrestrictedAttendance: true };
  if (auth.user.role !== 'TEACHER' || !classId) return false;
  const assignmentScope = { schoolId, teacherId: auth.user._id, sessionId, classId, dateKey };
  const classAssignments = await findClassTeacherAssignments(assignmentScope);
  if (classAssignments.length) return { classTeacher: true, classAssignments };
  const subjectTeacher = subjectId && await hasSubjectTeacherAssignment({ ...assignmentScope, subjectId });
  return subjectTeacher ? { classTeacher: false } : false;
}
async function attendanceSummary({ schoolId, sessionId, classId, studentId, fromDate, toDate, dateRanges }) {
  if (Array.isArray(dateRanges) && !dateRanges.length) return { present: 0, marked: 0, rate: null, trend: [] };
  const dateFilter = Array.isArray(dateRanges)
    ? { $or: dateRanges }
    : fromDate || toDate ? { dateKey: { ...(fromDate ? { $gte: fromDate } : {}), ...(toDate ? { $lte: toDate } : {}) } } : {};
  const query = { schoolId: objectId(schoolId), sessionId: objectId(sessionId), ...(classId ? { classId: objectId(classId) } : {}), ...(studentId ? { studentId: objectId(studentId) } : {}), ...dateFilter };
  const rows = await AttendanceRecord.aggregate([{ $match: query }, { $group: { _id: '$dateKey', present: { $sum: { $cond: [{ $eq: ['$status', 'PRESENT'] }, 1, 0] } }, marked: { $sum: 1 } } }, { $sort: { _id: 1 } }]);
  const totals = rows.reduce((result, row) => ({ present: result.present + row.present, marked: result.marked + row.marked }), { present: 0, marked: 0 });
  return { ...totals, rate: totals.marked ? Number(((totals.present / totals.marked) * 100).toFixed(2)) : null, trend: rows.map((row) => ({ date: row._id, present: row.present, marked: row.marked, rate: row.marked ? Number(((row.present / row.marked) * 100).toFixed(2)) : null })) };
}
async function performance({ schoolId, sessionId, classId, studentId, subjectId }) {
  const exams = await Examination.find({ schoolId, sessionId, ...(classId ? { 'classConfigs.classId': classId } : {}) }).sort({ createdAt: 1, _id: 1 }).lean();
  const points = [];
  for (const exam of exams) {
    const config = classConfig(exam, classId); if (!config) continue;
    const subjects = subjectId ? config.subjects.filter((subject) => same(subject.subjectId, subjectId)) : config.subjects;
    if (!subjects.length) continue;
    const marks = await Mark.find({ schoolId, examId: exam._id, classId, ...(studentId ? { studentId } : {}), subjectId: { $in: subjects.map((subject) => subject.subjectId) } }).lean();
    if (studentId) {
      const result = calculateResult({ config: { subjects }, studentId, marks });
      points.push({ examId: String(exam._id), examination: exam.name, status: exam.status, provisional: exam.status !== 'FINALIZED', complete: result.complete, percentage: result.totals.percentage, obtained: result.totals.obtained, maximum: result.totals.maximum });
    } else {
      const submitted = marks.filter((mark) => mark.status === 'SUBMITTED'); const obtained = submitted.reduce((sum, mark) => sum + Number(mark.score), 0); const maximum = submitted.reduce((sum, mark) => sum + Number(mark.maxMarksAtEntry), 0);
      points.push({ examId: String(exam._id), examination: exam.name, status: exam.status, provisional: exam.status !== 'FINALIZED', markEntries: submitted.length, percentage: maximum ? Number(((obtained / maximum) * 100).toFixed(2)) : null });
    }
  }
  return points;
}

export const analyticsRepository = {
  async student({ schoolId, auth, filters }) {
    const academicClass = await AcademicClass.findOne({ _id: filters.classId, schoolId, sessionId: filters.sessionId }).lean();
    const dateKey = filters.toDate ?? new Date().toISOString().slice(0, 10);
    const access = academicClass && await authorize({ schoolId, auth, sessionId: filters.sessionId, classId: filters.classId, subjectId: filters.subjectId, dateKey });
    if (!academicClass || !access) return denied;
    const enrollment = await Enrollment.findOne({ schoolId, sessionId: filters.sessionId, classId: filters.classId, studentId: filters.studentId }).lean(); if (!enrollment) return null;
    const dateRanges = access.classTeacher && !access.unrestrictedAttendance
      ? effectiveAssignmentDateRanges(access.classAssignments, { fromDate: filters.fromDate, toDate: dateKey })
      : undefined;
    const [attendance, examinations] = await Promise.all([
      access.classTeacher ? attendanceSummary({ schoolId, ...filters, dateRanges }) : Promise.resolve(undefined),
      performance({ schoolId, ...filters }),
    ]);
    const complete = examinations.filter((point) => point.complete && point.percentage != null); const change = complete.length > 1 ? Number((Number(complete.at(-1).percentage) - Number(complete.at(-2).percentage)).toFixed(6)) : null;
    return { scope: { sessionId: filters.sessionId, classId: filters.classId, studentId: filters.studentId, subjectId: filters.subjectId ?? null }, ...(attendance ? { attendance } : {}), examinations, indicators: { performanceChange: change, evidenceCount: complete.length, thresholdsApplied: false } };
  },
  async classSummary({ schoolId, auth, filters }) {
    const academicClass = await AcademicClass.findOne({ _id: filters.classId, schoolId, sessionId: filters.sessionId }).lean();
    const dateKey = filters.toDate ?? new Date().toISOString().slice(0, 10);
    const access = academicClass && await authorize({ schoolId, auth, sessionId: filters.sessionId, classId: filters.classId, subjectId: filters.subjectId, dateKey });
    if (!academicClass || !access) return denied;
    const dateRanges = access.classTeacher && !access.unrestrictedAttendance
      ? effectiveAssignmentDateRanges(access.classAssignments, { fromDate: filters.fromDate, toDate: dateKey })
      : undefined;
    const [attendance, examinations, subjects] = await Promise.all([
      access.classTeacher ? attendanceSummary({ schoolId, ...filters, dateRanges }) : Promise.resolve(undefined),
      performance({ schoolId, ...filters }),
      Subject.find({ schoolId, _id: { $in: academicClass.subjectIds } }, { name: 1 }).lean(),
    ]);
    const names = new Map(subjects.map((subject) => [String(subject._id), subject.name]));
    const subjectRows = await Mark.aggregate([{ $match: { schoolId: objectId(schoolId), sessionId: objectId(filters.sessionId), classId: objectId(filters.classId), status: 'SUBMITTED', ...(filters.subjectId ? { subjectId: objectId(filters.subjectId) } : {}) } }, { $group: { _id: '$subjectId', obtained: { $sum: '$score' }, maximum: { $sum: '$maxMarksAtEntry' }, entries: { $sum: 1 } } }]);
    return { scope: { sessionId: filters.sessionId, classId: filters.classId, subjectId: filters.subjectId ?? null }, ...(attendance ? { attendance } : {}), examinations, subjects: subjectRows.map((row) => ({ subjectId: String(row._id), subjectName: names.get(String(row._id)) ?? 'Unknown subject', markEntries: row.entries, averagePercentage: row.maximum ? Number(((row.obtained / row.maximum) * 100).toFixed(2)) : null })), indicators: { thresholdsApplied: false } };
  },
  async dashboard({ schoolId, auth, filters }) { return this.classSummary({ schoolId, auth, filters }); },
};
