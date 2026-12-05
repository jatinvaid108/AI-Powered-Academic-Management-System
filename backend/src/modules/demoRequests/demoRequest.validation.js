import { z } from 'zod';

const required = (max) => z.string().trim().min(1).max(max);
const optional = (max) => z.string().trim().max(max).optional().transform((value) => value || undefined);
export const demoRequestBody = z.strictObject({
  fullName: required(120),
  workEmail: required(254).pipe(z.email()),
  institutionName: required(160),
  requesterRole: required(120),
  schoolSizeRange: optional(80),
  priorities: optional(1000),
});
export const submissionKey = z.uuidv4();
