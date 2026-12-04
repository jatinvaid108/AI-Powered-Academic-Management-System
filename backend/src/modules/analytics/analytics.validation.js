import { z } from 'zod';
import { objectId } from '../admin/admin.validation.js';
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional();
export const classAnalyticsQuery = z.object({ sessionId: objectId, classId: objectId, subjectId: objectId.optional(), fromDate: date, toDate: date }).strict();
export const studentAnalyticsQuery = classAnalyticsQuery.extend({ studentId: objectId }).strict();
export function parse(schema, value) { const result = schema.safeParse(value); return result.success ? result.data : null; }
