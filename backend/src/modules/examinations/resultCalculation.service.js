import { defaultAcademicPolicy, gradeFor, roundForDisplay } from '../academic/academicPolicy.js';

// Results intentionally have no persisted projection: marks and the exam configuration are authoritative.
function decimal(value) {
  if (!Number.isFinite(value)) throw new Error('A finite mark is required');
  const [whole, fraction = ''] = decimalText(value).replace(/^\+/, '').split('.');
  const scale = 10n ** BigInt(fraction.length);
  return { integer: BigInt(`${whole}${fraction}`), scale };
}
function decimalText(value) {
  const text = String(value);
  if (!/[eE]/.test(text)) return text;
  const [coefficient, exponentText] = text.toLowerCase().split('e');
  const exponent = Number(exponentText); const negative = coefficient.startsWith('-');
  const digits = coefficient.replace(/^-/, '').replace('.', ''); const originalPoint = coefficient.replace(/^-/, '').split('.')[0].length;
  const point = originalPoint + exponent; const prefix = negative ? '-' : '';
  if (point <= 0) return `${prefix}0.${'0'.repeat(-point)}${digits}`;
  if (point >= digits.length) return `${prefix}${digits}${'0'.repeat(point - digits.length)}`;
  return `${prefix}${digits.slice(0, point)}.${digits.slice(point)}`;
}
function add(left, right) {
  const scale = left.scale > right.scale ? left.scale : right.scale;
  return { integer: left.integer * (scale / left.scale) + right.integer * (scale / right.scale), scale };
}
function format({ integer, scale }) {
  const negative = integer < 0n; const value = (negative ? -integer : integer).toString().padStart(scale.toString().length, '0');
  const decimalPlaces = scale.toString().length - 1;
  const output = decimalPlaces ? `${value.slice(0, -decimalPlaces) || '0'}.${value.slice(-decimalPlaces)}`.replace(/\.?0+$/, '') : value;
  return negative ? `-${output}` : output;
}
function percentage(obtained, maximum) {
  if (maximum.integer === 0n) return null;
  const precision = 1_000_000n;
  const numerator = obtained.integer * maximum.scale * 100n * precision;
  const denominator = obtained.scale * maximum.integer;
  const rounded = (numerator * 2n + denominator) / (denominator * 2n);
  return Number(rounded) / Number(precision);
}

export function calculateResult({ config, marks, studentId, policy = defaultAcademicPolicy }) {
  const bySubject = new Map(marks.filter((mark) => String(mark.studentId) === String(studentId)).map((mark) => [String(mark.subjectId), mark]));
  const subjects = config.subjects.map((subject) => {
    const mark = bySubject.get(String(subject.subjectId));
    const complete = Boolean(mark?.status === 'SUBMITTED');
    const rawPercentage = complete ? percentage(decimal(mark.score), decimal(subject.maxMarks)) : null;
    const passStatus = complete ? (rawPercentage >= policy.results.passPercentage ? 'PASS' : 'FAIL') : 'INCOMPLETE';
    return { subjectId: subject.subjectId, score: mark?.score ?? null, absence: Boolean(mark?.absence), maxMarks: subject.maxMarks, status: mark?.status ?? 'MISSING', complete, percentage: rawPercentage == null ? null : roundForDisplay(rawPercentage, policy.results.displayDecimalPlaces), rawPercentage, grade: gradeFor(rawPercentage, policy), passStatus };
  });
  const complete = subjects.every((subject) => subject.complete);
  const entered = subjects.filter((subject) => subject.score !== null);
  const totalObtained = entered.reduce((sum, subject) => add(sum, decimal(subject.score)), { integer: 0n, scale: 1n });
  const totalMaximum = config.subjects.reduce((sum, subject) => add(sum, decimal(subject.maxMarks)), { integer: 0n, scale: 1n });
  const rawPercentage = complete ? percentage(totalObtained, totalMaximum) : null;
  const hasSubjectFailure = subjects.some((subject) => subject.passStatus === 'FAIL');
  return {
    subjects,
    complete,
    totals: { obtained: format(totalObtained), maximum: format(totalMaximum), percentage: rawPercentage == null ? null : roundForDisplay(rawPercentage, policy.results.displayDecimalPlaces), rawPercentage },
    grade: gradeFor(rawPercentage, policy),
    passStatus: !complete ? 'INCOMPLETE' : (hasSubjectFailure ? 'FAIL' : 'PASS'),
    policyVersion: policy.version,
  };
}
