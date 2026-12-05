import { z } from 'zod';

export const objectId = z.string().regex(/^[a-fA-F0-9]{24}$/);
const text = (max) => z.string().trim().min(1).max(max);
const optionalText = (max) => z.string().trim().max(max).transform((value) => value || undefined).optional();
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => Number.isFinite(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().startsWith(value));
export const pagination = z.object({ page: z.coerce.number().int().min(1).max(10000).default(1), limit: z.coerce.number().int().min(1).max(100).default(20), search: z.string().trim().max(100).optional() }).strict();
export const sessionCreate = z.object({ name: text(80), startDate: date, endDateExclusive: date }).strict().refine((value) => value.startDate < value.endDateExclusive);
export const sessionUpdate = z.object({ name: text(80).optional(), startDate: date.optional(), endDateExclusive: date.optional() }).strict().refine((value) => Object.keys(value).length > 0).refine((value) => !value.startDate || !value.endDateExclusive || value.startDate < value.endDateExclusive);
export const sessionStatus = z.object({ status: z.enum(['ACTIVE', 'CLOSED']) }).strict();
export const subjectCreate = z.object({ name: text(100), code: optionalText(40) }).strict();
export const subjectUpdate = z.object({ name: text(100).optional(), code: optionalText(40), status: z.enum(['ACTIVE', 'ARCHIVED']).optional() }).strict().refine((value) => Object.keys(value).length > 0);
export const classCreate = z.object({ sessionId: objectId, grade: text(80), section: z.string().trim().max(80).default(''), subjectIds: z.array(objectId).max(100).default([]) }).strict();
export const classUpdate = z.object({ grade: text(80).optional(), section: z.string().trim().max(80).optional(), subjectIds: z.array(objectId).max(100).optional(), status: z.enum(['ACTIVE', 'ARCHIVED']).optional() }).strict().refine((value) => Object.keys(value).length > 0);
export const teacherCreate = z.object({ name: text(120), email: z.string().trim().email().max(254) }).strict();
export const teacherUpdate = z.object({ name: text(120).optional(), email: z.string().trim().email().max(254).optional() }).strict().refine((value) => Object.keys(value).length > 0);
export const accountStatus = z.object({ status: z.enum(['INVITED', 'ACTIVE', 'DISABLED']) }).strict();
export const studentCreate = z.object({ admissionId: text(80), name: text(120), registeredDate: date.optional() }).strict();
export const studentUpdate = z.object({ name: text(120).optional(), status: z.enum(['ACTIVE', 'INACTIVE']).optional(), registeredDate: date.optional() }).strict().refine((value) => Object.keys(value).length > 0);
const optionalRoll = optionalText(40);
export const enrollmentCreate = z.object({ sessionId: objectId, classId: objectId, startDate: date, rollNumber: optionalRoll }).strict();
export const enrollmentTransfer = z.object({ classId: objectId, startDate: date, rollNumber: optionalRoll, endReason: optionalText(120) }).strict();
export const assignmentCreate = z.object({ sessionId: objectId, classId: objectId, teacherId: objectId, kind: z.enum(['CLASS', 'SUBJECT']), subjectId: objectId.nullable().optional(), startDate: date }).strict().superRefine((value, ctx) => {
  if ((value.kind === 'CLASS') !== (value.subjectId == null)) ctx.addIssue({ code: 'custom', path: ['subjectId'], message: 'Invalid assignment subject' });
});
export const assignmentEnd = z.object({ endDateExclusive: date }).strict();
export function parse(schema, input) { const result = schema.safeParse(input); if (!result.success) return null; return result.data; }
export function key(value) { return value.trim().replace(/\s+/g, ' ').toLocaleLowerCase(); }
