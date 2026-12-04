import { z } from 'zod';

const gradeBands = [
  { grade: 'A+', minimum: 90 }, { grade: 'A', minimum: 80 }, { grade: 'B+', minimum: 70 },
  { grade: 'B', minimum: 60 }, { grade: 'C', minimum: 50 }, { grade: 'D', minimum: 33 }, { grade: 'F', minimum: 0 },
];

const policySchema = z.object({
  version: z.string().trim().min(1).max(80),
  timezone: z.literal('Asia/Kolkata'),
  marks: z.object({ maximumDecimalPlaces: z.literal(2), examinationAbsenceScoresZero: z.literal(true), customWeighting: z.literal(false) }).strict(),
  results: z.object({ displayDecimalPlaces: z.literal(2), passPercentage: z.literal(33), requireEverySubjectToPass: z.literal(true), missingMarksAreIncomplete: z.literal(true) }).strict(),
  grades: z.array(z.object({ grade: z.enum(['A+', 'A', 'B+', 'B', 'C', 'D', 'F']), minimum: z.number().min(0).max(100) }).strict()).length(7),
}).strict().superRefine((policy, context) => {
  if (JSON.stringify(policy.grades) !== JSON.stringify(gradeBands)) context.addIssue({ code: 'custom', path: ['grades'], message: 'The approved grade bands may not be changed in this MVP policy' });
});

export const defaultAcademicPolicy = Object.freeze({
  version: 'mvp-demo-2026-v1',
  timezone: 'Asia/Kolkata',
  marks: { maximumDecimalPlaces: 2, examinationAbsenceScoresZero: true, customWeighting: false },
  results: { displayDecimalPlaces: 2, passPercentage: 33, requireEverySubjectToPass: true, missingMarksAreIncomplete: true },
  grades: gradeBands,
});

export function loadAcademicPolicy(value) {
  if (!value) return defaultAcademicPolicy;
  let parsed;
  try { parsed = JSON.parse(value); } catch { throw new Error('Invalid academic policy configuration'); }
  const result = policySchema.safeParse(parsed);
  if (!result.success) throw new Error('Invalid academic policy configuration');
  return result.data;
}

export function roundForDisplay(value, decimalPlaces = 2) {
  if (value == null) return null;
  const factor = 10 ** decimalPlaces;
  return Math.round((Number(value) + Number.EPSILON) * factor) / factor;
}

export function gradeFor(percentage, policy = defaultAcademicPolicy) {
  if (percentage == null) return null;
  return policy.grades.find((band) => percentage >= band.minimum)?.grade ?? 'F';
}
