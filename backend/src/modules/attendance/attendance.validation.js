import { z } from 'zod';
import { objectId, pagination } from '../admin/admin.validation.js';

export const dateKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => Number.isFinite(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().startsWith(value));
const status = z.enum(['PRESENT', 'ABSENT']);
const record = z.object({ studentId: objectId, status }).strict();
export const registerQuery = z.object({ sessionId: objectId, classId: objectId, date: dateKey }).strict();
export const registerWrite = z.object({ expectedVersion: z.number().int().min(0), records: z.array(record).min(1).max(500), submit: z.boolean().default(false) }).strict().superRefine((value, ctx) => {
  if (new Set(value.records.map((item) => item.studentId)).size !== value.records.length) ctx.addIssue({ code: 'custom', path: ['records'], message: 'Students must be unique' });
});
export const correctionWrite = z.object({ expectedVersion: z.number().int().min(0), reason: z.string().trim().min(1).max(500), records: z.array(record).min(1).max(500) }).strict().superRefine((value, ctx) => {
  if (new Set(value.records.map((item) => item.studentId)).size !== value.records.length) ctx.addIssue({ code: 'custom', path: ['records'], message: 'Students must be unique' });
});
export const historyQuery = pagination.extend({ sessionId: objectId.optional(), classId: objectId.optional(), studentId: objectId.optional(), fromDate: dateKey.optional(), toDate: dateKey.optional(), status: z.enum(['DRAFT', 'SUBMITTED', 'LOCKED']).optional() }).strict().refine((value) => !value.fromDate || !value.toDate || value.fromDate <= value.toDate);
