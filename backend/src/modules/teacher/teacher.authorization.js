import { AuthError } from '../auth/authErrors.js';
import { hasAnySubjectTeacherAssignment, hasClassTeacherAssignment } from '../academic/teacherAssignment.authorization.js';
import { TeacherAssignment } from '../academic/teacherAssignment.model.js';

const forbidden = () => new AuthError('FORBIDDEN', 403, 'Access denied');

export async function requireTeacherClassAccess({ auth, sessionId, classId, dateKey }) {
  if (auth.user.role !== 'TEACHER') throw forbidden();
  const common = { schoolId: auth.user.schoolId, teacherId: auth.user._id, sessionId, classId, dateKey };
  if (await hasClassTeacherAssignment(common)) return { classTeacher: true };
  const subjectTeacher = await hasAnySubjectTeacherAssignment(common);
  if (!subjectTeacher) throw forbidden();
  return { classTeacher: false };
}

export async function requireAttendanceAccess({ auth, sessionId, classId, dateKey, throughDate = dateKey }) {
  if (auth.user.role === 'SCHOOL_ADMIN') return;
  if (auth.user.role !== 'TEACHER' || !await TeacherAssignment.exists({ schoolId: auth.user.schoolId, teacherId: auth.user._id, sessionId, classId, kind: 'CLASS', status: 'ACTIVE', startDate: { $lte: dateKey }, $or: [{ endDateExclusive: null }, { endDateExclusive: { $gt: throughDate } }] })) throw forbidden();
}
