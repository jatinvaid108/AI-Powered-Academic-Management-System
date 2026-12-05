import { z } from 'zod';

export const recordId = (row) => row?._id || row?.id;
export const today = () => new Date().toISOString().slice(0, 10);
export const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a date.')
  .refine(
    (value) =>
      Number.isFinite(Date.parse(`${value}T00:00:00Z`)) &&
      new Date(`${value}T00:00:00Z`).toISOString().startsWith(value),
    'Choose a valid date.',
  );
const text = (max) => z.string().trim().min(1, 'This field is required.').max(max);
const optional = (max) => z.string().trim().max(max).optional();
const id = z.string().regex(/^[a-fA-F0-9]{24}$/, 'Choose a record.');
const name = { key: 'name', label: 'Name', maxLength: 120 };
const date = (key, label) => ({ key, label, type: 'date' });
export const sessionField = { key: 'sessionId', label: 'Academic session', source: 'sessions' };
export const classField = { key: 'classId', label: 'Class and section', source: 'classes' };
export const resourceConfig = {
  sessions: {
    title: 'Academic sessions',
    singular: 'session',
    statuses: ['PLANNED', 'ACTIVE', 'CLOSED'],
    fields: [
      { ...name, maxLength: 80 },
      date('startDate', 'Start date'),
      date('endDateExclusive', 'End date (exclusive)'),
    ],
    schema: z
      .object({ name: text(80), startDate: day, endDateExclusive: day })
      .refine((value) => value.startDate < value.endDateExclusive, {
        path: ['endDateExclusive'],
        message: 'End must be after start.',
      }),
  },
  subjects: {
    title: 'Subjects',
    singular: 'subject',
    statuses: ['ACTIVE', 'ARCHIVED'],
    fields: [
      { ...name, maxLength: 100 },
      { key: 'code', label: 'Subject code', optional: true, maxLength: 40 },
    ],
    schema: z.object({ name: text(100), code: optional(40) }),
  },
  classes: {
    title: 'Classes and sections',
    singular: 'class',
    statuses: ['ACTIVE', 'ARCHIVED'],
    fields: [
      sessionField,
      { key: 'grade', label: 'Class / grade', maxLength: 80 },
      { key: 'section', label: 'Section', optional: true, maxLength: 80 },
      { key: 'subjectIds', label: 'Subjects', source: 'subjects', multiple: true, optional: true },
    ],
    schema: z.object({
      sessionId: id,
      grade: text(80),
      section: optional(80),
      subjectIds: z.array(id).max(100),
    }),
  },
  teachers: {
    title: 'Teachers',
    singular: 'teacher',
    statuses: ['INVITED', 'ACTIVE', 'DISABLED'],
    fields: [name, { key: 'email', label: 'Work email', type: 'email', maxLength: 254 }],
    schema: z.object({
      name: text(120),
      email: z.string().trim().email('Enter a valid email.').max(254),
    }),
  },
  students: {
    title: 'Students',
    singular: 'student',
    statuses: ['ACTIVE', 'INACTIVE'],
    fields: [
      { key: 'admissionId', label: 'Admission identifier', maxLength: 80 },
      name,
      { ...date('registeredDate', 'Registration date'), optional: true },
    ],
    schema: z.object({
      admissionId: text(80),
      name: text(120),
      registeredDate: z.union([day, z.literal('')]).optional(),
    }),
  },
  assignments: {
    title: 'Teacher assignments',
    singular: 'assignment',
    statuses: ['ACTIVE', 'ENDED'],
    fields: [
      { ...sessionField, activeOnly: true },
      classField,
      { key: 'teacherId', label: 'Teacher', source: 'teachers' },
      {
        key: 'kind',
        label: 'Responsibility',
        options: [
          ['CLASS', 'Class teacher'],
          ['SUBJECT', 'Subject teacher'],
        ],
      },
      { key: 'subjectId', label: 'Subject', source: 'subjects', optional: true },
      date('startDate', 'Effective from'),
    ],
    schema: z
      .object({
        sessionId: id,
        classId: id,
        teacherId: id,
        kind: z.enum(['CLASS', 'SUBJECT']),
        subjectId: z.string().nullable().optional(),
        startDate: day,
      })
      .refine((value) => value.kind === 'CLASS' || id.safeParse(value.subjectId).success, {
        path: ['subjectId'],
        message: 'Choose a subject for subject teaching.',
      }),
  },
};
export const enrollmentFields = [
  { ...sessionField, activeOnly: true },
  classField,
  date('startDate', 'Effective from'),
  { key: 'rollNumber', label: 'Roll number', optional: true, maxLength: 40 },
];
export const enrollmentSchema = z.object({
  sessionId: id,
  classId: id,
  startDate: day,
  rollNumber: optional(40),
});
export const transferSchema = z.object({
  classId: id,
  startDate: day,
  rollNumber: optional(40),
  endReason: optional(120),
});
export const endSchema = z.object({ endDateExclusive: day });
export const endFields = [date('endDateExclusive', 'End date (exclusive)')];
export function editFields(resource) {
  return resourceConfig[resource].fields.filter(
    (field) =>
      !(resource === 'classes' && field.key === 'sessionId') &&
      !(resource === 'students' && field.key === 'admissionId'),
  );
}
export function editSchema(resource) {
  if (resource === 'classes') return resourceConfig.classes.schema.omit({ sessionId: true });
  if (resource === 'students') return resourceConfig.students.schema.omit({ admissionId: true });
  return resourceConfig[resource].schema;
}
