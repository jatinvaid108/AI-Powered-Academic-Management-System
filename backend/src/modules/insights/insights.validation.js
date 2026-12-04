import { z } from 'zod';
import { objectId, pagination } from '../admin/admin.validation.js';

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional();
const text = z.string().trim().min(1).max(500);
export const generateInsight = z.object({ sessionId: objectId, classId: objectId, studentId: objectId, subjectId: objectId.optional(), fromDate: date, toDate: date }).strict().refine((value) => !value.fromDate || !value.toDate || value.fromDate <= value.toDate);
export const manualRemark = generateInsight.extend({ text }).strict();
export const insightList = pagination.extend({ sessionId: objectId.optional(), classId: objectId.optional(), studentId: objectId.optional(), subjectId: objectId.optional(), status: z.enum(['DRAFT', 'APPROVED', 'DISCARDED', 'STALE']).optional(), kind: z.enum(['ATTENDANCE_CONCERN', 'PERFORMANCE_TREND', 'REMARK', 'OVERVIEW']).optional() }).strict();
export const reviewInsight = z.object({ action: z.enum(['APPROVE', 'DISCARD']), text: z.string().trim().min(1).max(500).optional() }).strict();
export function parse(schema, input) { const result = schema.safeParse(input); return result.success ? result.data : null; }
