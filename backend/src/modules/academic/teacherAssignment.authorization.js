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

export async function findClassTeacherAssignments({ schoolId, teacherId, sessionId, classId, dateKey }) {
  return TeacherAssignment.find({
    ...activeAssignmentFilter({ schoolId, teacherId, sessionId, classId, dateKey }),
    kind: 'CLASS',
  }, { startDate: 1, endDateExclusive: 1 }).lean();
}

export function effectiveAssignmentDateRanges(assignments, { fromDate, toDate } = {}) {
  return assignments.flatMap((assignment) => {
    const startDate = fromDate && fromDate > assignment.startDate ? fromDate : assignment.startDate;
    const endDateExclusive = assignment.endDateExclusive || undefined;
    if ((toDate && startDate > toDate) || (endDateExclusive && startDate >= endDateExclusive)) return [];
    return [{ dateKey: {
      $gte: startDate,
      ...(toDate ? { $lte: toDate } : {}),
      ...(endDateExclusive ? { $lt: endDateExclusive } : {}),
    } }];
  });
}
