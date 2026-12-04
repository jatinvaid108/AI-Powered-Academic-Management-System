import { z } from 'zod';

const schema = z.object({
  version: z.string().trim().min(1).max(80),
  rules: z.object({
    attendanceRateBelow: z.number().finite().min(0).max(100).optional(),
    consecutiveAbsencesAtLeast: z.number().int().min(1).max(365).optional(),
    performanceChangeAtMost: z.number().finite().min(-100).max(100).optional(),
    minimumMarkedDays: z.number().int().min(1).max(365).optional(),
    minimumComparableExaminations: z.number().int().min(2).max(8).optional(),
  }).strict().refine((rules) => Object.keys(rules).some((key) => ['attendanceRateBelow', 'consecutiveAbsencesAtLeast', 'performanceChangeAtMost'].includes(key)), 'At least one observation rule is required'),
}).strict();

export function loadInsightPolicy(value) {
  if (!value) return null;
  let parsed;
  try { parsed = JSON.parse(value); } catch { throw new Error('Invalid AI insight policy configuration'); }
  const result = schema.safeParse(parsed);
  if (!result.success) throw new Error('Invalid AI insight policy configuration');
  return result.data;
}
