import { TeacherAssignment } from './teacherAssignment.model.js';

function effectiveOn(dateKey) {
  if (typeof dateKey !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) throw new Error('A valid school-local date is required');
  return { startDate: { $lte: dateKey }, $or: [{ endDateExclusive: null }, { endDateExclusive: { $gt: dateKey } }] };
}

export function activeAssignmentFilter({ schoolId, teacherId, sessionId, classId, dateKey }) {
  return { schoolId, teacherId, sessionId, ...(classId ? { classId } : {}), status: 'ACTIVE', ...effectiveOn(dateKey) };
}

export async function hasClassTeacherAssignment({ schoolId, teacherId, sessionId, classId, dateKey }) {
  return Boolean(await TeacherAssignment.exists({ ...activeAssignmentFilter({ schoolId, teacherId, sessionId, classId, dateKey }), kind: 'CLASS' }));
}

export async function hasSubjectTeacherAssignment({ schoolId, teacherId, sessionId, classId, subjectId, dateKey }) {
  return Boolean(await TeacherAssignment.exists({ ...activeAssignmentFilter({ schoolId, teacherId, sessionId, classId, dateKey }), kind: 'SUBJECT', subjectId }));
}

export async function hasAnySubjectTeacherAssignment({ schoolId, teacherId, sessionId, classId, dateKey }) {
  return Boolean(await TeacherAssignment.exists({ ...activeAssignmentFilter({ schoolId, teacherId, sessionId, classId, dateKey }), kind: 'SUBJECT' }));
}
