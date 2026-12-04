import { z } from 'zod';
import { objectId, pagination } from '../admin/admin.validation.js';

const text = (max) => z.string().trim().min(1).max(max);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => Number.isFinite(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().startsWith(value));
const finiteNumber = z.number().finite();
const markNumber = finiteNumber.gte(0).refine((value) => Number(value.toFixed(2)) === value, 'At most two decimal places are allowed');

const subjectConfig = z.object({ subjectId: objectId, maxMarks: finiteNumber.gt(0), examDate: date.optional() }).strict();
const classConfig = z.object({ classId: objectId, subjects: z.array(subjectConfig).min(1).max(100) }).strict().superRefine((value, ctx) => {
  if (new Set(value.subjects.map((subject) => subject.subjectId)).size !== value.subjects.length) ctx.addIssue({ code: 'custom', path: ['subjects'], message: 'Subjects must be unique' });
});

export const examinationCreate = z.object({ name: text(120), sessionId: objectId, classConfigs: z.array(classConfig).min(1).max(100) }).strict().superRefine((value, ctx) => {
  if (new Set(value.classConfigs.map((config) => config.classId)).size !== value.classConfigs.length) ctx.addIssue({ code: 'custom', path: ['classConfigs'], message: 'Classes must be unique' });
});
export const examinationUpdate = z.object({ name: text(120).optional(), classConfigs: z.array(classConfig).min(1).max(100).optional(), expectedVersion: z.number().int().min(0) }).strict().superRefine((value, ctx) => {
  if (new Set(value.classConfigs?.map((config) => config.classId) ?? []).size !== (value.classConfigs?.length ?? 0)) ctx.addIssue({ code: 'custom', path: ['classConfigs'], message: 'Classes must be unique' });
  if (!value.name && !value.classConfigs) ctx.addIssue({ code: 'custom', message: 'At least one change is required' });
});
export const examinationTransition = z.object({ status: z.enum(['OPEN', 'REVIEW', 'FINALIZED']), expectedVersion: z.number().int().min(0), reason: z.string().trim().min(1).max(500).optional() }).strict();
export const examinationReopen = z.object({ expectedVersion: z.number().int().min(0), reason: z.string().trim().min(1).max(500) }).strict();
export const examinationList = pagination.extend({ sessionId: objectId.optional(), classId: objectId.optional(), status: z.enum(['DRAFT', 'OPEN', 'REVIEW', 'FINALIZED']).optional() }).strict();

const markEntry = z.object({ studentId: objectId, score: markNumber, absent: z.boolean().default(false), expectedVersion: z.number().int().min(0), submit: z.boolean().default(false) }).strict().refine((value) => !value.absent || value.score === 0, { message: 'An examination absence must score zero' });
export const marksWrite = z.object({ sessionId: objectId, classId: objectId, subjectId: objectId, marks: z.array(markEntry).min(1).max(300) }).strict().superRefine((value, ctx) => {
  if (new Set(value.marks.map((mark) => mark.studentId)).size !== value.marks.length) ctx.addIssue({ code: 'custom', path: ['marks'], message: 'Students must be unique' });
});
export const markCorrection = z.object({ expectedVersion: z.number().int().min(0), score: markNumber, absent: z.boolean().default(false), submit: z.boolean().default(true), reason: z.string().trim().min(1).max(500) }).strict().refine((value) => !value.absent || value.score === 0, { message: 'An examination absence must score zero' });
export const markRosterQuery = z.object({ sessionId: objectId, classId: objectId, subjectId: objectId }).strict();
export const resultQuery = z.object({ sessionId: objectId.optional(), classId: objectId.optional(), studentId: objectId.optional(), status: z.enum(['DRAFT', 'OPEN', 'REVIEW', 'FINALIZED']).optional() }).strict();

export function parse(schema, input) { const result = schema.safeParse(input); return result.success ? result.data : null; }
