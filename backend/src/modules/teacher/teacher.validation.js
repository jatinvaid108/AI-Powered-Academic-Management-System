import { z } from 'zod';
import { objectId, pagination } from '../admin/admin.validation.js';
import { dateKey } from '../attendance/attendance.validation.js';

export const teacherList = pagination.extend({ sessionId: objectId.optional(), classId: objectId.optional(), date: dateKey.optional() }).strict();
export const teacherClassQuery = z.object({ date: dateKey.optional() }).strict();
