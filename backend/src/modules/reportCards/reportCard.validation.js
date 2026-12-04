import { z } from 'zod';
import { objectId, pagination } from '../admin/admin.validation.js';

export const reportDraftRequest = z.object({ examId: objectId, classId: objectId, studentId: objectId }).strict();
export const classDraftRequest = z.object({ examId: objectId, classId: objectId }).strict();
export const reportCardList = pagination.extend({ sessionId: objectId.optional(), examId: objectId.optional(), classId: objectId.optional(), studentId: objectId.optional(), status: z.enum(['ISSUED', 'SUPERSEDED', 'VOID']).optional() }).strict();
export const reportCardSupersede = reportDraftRequest.extend({ reason: z.string().trim().min(1).max(500) }).strict();
export function parse(schema, value) { const result = schema.safeParse(value); return result.success ? result.data : null; }
