import { AcademicSession } from '../academic/academicSession.model.js';
import { AcademicClass } from '../academic/class.model.js';
import { Subject } from '../academic/subject.model.js';
import { TeacherAssignment } from '../academic/teacherAssignment.model.js';
import { Enrollment } from '../students/enrollment.model.js';
import { Student } from '../students/student.model.js';
import { AttendanceRegister } from '../attendance/attendanceRegister.model.js';
import { AttendanceRecord } from '../attendance/attendanceRecord.model.js';
import { attendanceRepository } from '../attendance/attendance.repository.js';
import { effectiveAssignmentDateRanges } from '../academic/teacherAssignment.authorization.js';

const todayKey = () => new Date().toISOString().slice(0, 10);
const effective = (dateKey) => ({ status: 'ACTIVE', startDate: { $lte: dateKey }, $or: [{ endDateExclusive: null }, { endDateExclusive: { $gt: dateKey } }] });
const regex = (value) => new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
async function selectedSession(schoolId, sessionId) { return AcademicSession.findOne({ schoolId, ...(sessionId ? { _id: sessionId } : { status: 'ACTIVE' }) }).lean(); }
async function teacherAssignments({ schoolId, teacherId, sessionId, classId, dateKey }) { return TeacherAssignment.find({ schoolId, teacherId, sessionId, ...(classId ? { classId } : {}), ...effective(dateKey) }).lean(); }
async function classesForAssignments(assignments, schoolId) {
  const classIds = [...new Set(assignments.map((assignment) => String(assignment.classId)))];
  const subjectIds = [...new Set(assignments.filter((assignment) => assignment.subjectId).map((assignment) => String(assignment.subjectId)))];
  const [classes, subjects] = await Promise.all([AcademicClass.find({ schoolId, _id: { $in: classIds } }).lean(), Subject.find({ schoolId, _id: { $in: subjectIds } }, { name: 1, code: 1 }).lean()]);
  const subjectsById = new Map(subjects.map((subject) => [String(subject._id), subject]));
  return classes.map((academicClass) => ({ class: academicClass, assignments: assignments.filter((assignment) => String(assignment.classId) === String(academicClass._id)).map((assignment) => ({ ...assignment, subject: assignment.subjectId ? subjectsById.get(String(assignment.subjectId)) ?? null : null })) }));
}
async function authorizedEnrollment({ schoolId, teacherId, studentId, sessionId, classId, dateKey }) {
  const assignments = await teacherAssignments({ schoolId, teacherId, sessionId, classId, dateKey });
  if (!assignments.length) return null;
  const enrollment = await Enrollment.findOne({ schoolId, studentId, sessionId, classId, startDate: { $lte: dateKey }, $or: [{ endDateExclusive: null }, { endDateExclusive: { $gt: dateKey } }] }).lean();
  return enrollment ? { enrollment, assignments } : null;
}

export const teacherRepository = {
  async dashboard({ schoolId, teacherId, dateKey = todayKey() }) {
    const session = await selectedSession(schoolId); if (!session) return { activeSession: null, assignedClasses: [], attendance: { present: 0, absent: 0, marked: 0, missing: 0, attendanceRate: null, registers: 0 } };
    const assignments = await teacherAssignments({ schoolId, teacherId, sessionId: session._id, dateKey });
    const classes = await classesForAssignments(assignments, schoolId);
    const classTeacherIds = assignments.filter((assignment) => assignment.kind === 'CLASS').map((assignment) => assignment.classId);
    const attendance = classTeacherIds.length ? await attendanceRepository.summary({ schoolId, filters: { sessionId: session._id, classId: { $in: classTeacherIds }, fromDate: dateKey, toDate: dateKey } }) : { present: 0, absent: 0, marked: 0, missing: 0, attendanceRate: null, registers: 0 };
    return { activeSession: session, assignedClasses: classes, attendance };
  },
  async classes({ schoolId, teacherId, filters }) {
    const dateKey = filters.date || todayKey(); const session = await selectedSession(schoolId, filters.sessionId); if (!session) return { items: [], total: 0, page: filters.page, limit: filters.limit };
    const assignments = await teacherAssignments({ schoolId, teacherId, sessionId: session._id, classId: filters.classId, dateKey }); const items = await classesForAssignments(assignments, schoolId);
    return { items: items.slice((filters.page - 1) * filters.limit, filters.page * filters.limit), total: items.length, page: filters.page, limit: filters.limit, session };
  },
  async roster({ schoolId, teacherId, classId, dateKey = todayKey() }) {
    const academicClass = await AcademicClass.findOne({ _id: classId, schoolId, status: 'ACTIVE' }).lean(); if (!academicClass) return null;
    const assignments = await teacherAssignments({ schoolId, teacherId, sessionId: academicClass.sessionId, classId, dateKey }); if (!assignments.length) return { forbidden: true };
    const enrollments = await Enrollment.find({ schoolId, sessionId: academicClass.sessionId, classId, startDate: { $lte: dateKey }, $or: [{ endDateExclusive: null }, { endDateExclusive: { $gt: dateKey } }] }).sort({ rollKey: 1, _id: 1 }).lean();
    const students = await Student.find({ schoolId, _id: { $in: enrollments.map((item) => item.studentId) } }).lean(); const studentById = new Map(students.map((student) => [String(student._id), student]));
    return { class: academicClass, enrollments: enrollments.map((enrollment) => ({ enrollment, student: studentById.get(String(enrollment.studentId)) })).filter((item) => item.student) };
  },
  async students({ schoolId, teacherId, filters }) {
    const dateKey = filters.date || todayKey(); const session = await selectedSession(schoolId, filters.sessionId); if (!session) return { items: [], total: 0, page: filters.page, limit: filters.limit };
    const assignments = await teacherAssignments({ schoolId, teacherId, sessionId: session._id, classId: filters.classId, dateKey }); const classIds = [...new Set(assignments.map((assignment) => String(assignment.classId)))]; if (!classIds.length) return { items: [], total: 0, page: filters.page, limit: filters.limit };
    const enrollments = await Enrollment.find({ schoolId, sessionId: session._id, classId: { $in: classIds }, startDate: { $lte: dateKey }, $or: [{ endDateExclusive: null }, { endDateExclusive: { $gt: dateKey } }] }).lean();
    const studentFilter = { schoolId, _id: { $in: enrollments.map((item) => item.studentId) }, ...(filters.search ? { $or: [{ name: regex(filters.search) }, { admissionId: regex(filters.search) }] } : {}) };
    const [students, total] = await Promise.all([Student.find(studentFilter).sort({ name: 1, _id: 1 }).skip((filters.page - 1) * filters.limit).limit(filters.limit).lean(), Student.countDocuments(studentFilter)]);
    const enrollmentByStudent = new Map(enrollments.map((enrollment) => [String(enrollment.studentId), enrollment]));
    return { items: students.map((student) => ({ student, enrollment: enrollmentByStudent.get(String(student._id)) })), total, page: filters.page, limit: filters.limit, session };
  },
  async studentDetail({ schoolId, teacherId, studentId, sessionId, classId, dateKey = todayKey() }) {
    const result = await authorizedEnrollment({ schoolId, teacherId, studentId, sessionId, classId, dateKey }); if (!result) return null;
    const student = await Student.findOne({ _id: studentId, schoolId }).lean(); if (!student) return null;
    const classAssignments = result.assignments.filter((assignment) => assignment.kind === 'CLASS');
    if (!classAssignments.length) return { student, enrollment: result.enrollment };
    const dateRanges = effectiveAssignmentDateRanges(classAssignments, { toDate: dateKey });
    if (!dateRanges.length) return { student, enrollment: result.enrollment };
    const historyFilter = { schoolId, sessionId, classId, studentId, $or: dateRanges };
    const [registers, history] = await Promise.all([
      AttendanceRegister.find({ ...historyFilter, status: { $in: ['SUBMITTED', 'LOCKED'] }, expectedEnrollmentIds: result.enrollment._id }).lean(),
      AttendanceRecord.find(historyFilter).sort({ dateKey: -1, _id: -1 }).limit(100).lean(),
    ]);
    const summaryRecords = await AttendanceRecord.find({
      schoolId, sessionId, classId, studentId,
      registerId: { $in: registers.map((register) => register._id) },
    }, { status: 1, registerId: 1 }).lean();
    const present = summaryRecords.filter((record) => record.status === 'PRESENT').length;
    const absent = summaryRecords.filter((record) => record.status === 'ABSENT').length;
    const marked = present + absent;
    const attendance = {
      present, absent, marked, missing: Math.max(0, registers.length - marked),
      attendanceRate: marked ? Number(((present / marked) * 100).toFixed(2)) : null,
      registers: registers.length,
    };
    return { student, enrollment: result.enrollment, attendance, attendanceHistory: history };
  },
};
