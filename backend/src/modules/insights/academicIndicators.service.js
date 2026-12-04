import crypto from 'node:crypto';

const round = (value) => Number(Number(value).toFixed(2));

export function attendanceIndicators(records = []) {
  const ordered = [...records].sort((left, right) => left.dateKey.localeCompare(right.dateKey));
  const markedRows = ordered.filter((record) => record.status === 'PRESENT' || record.status === 'ABSENT');
  const marked = markedRows.length;
  const present = markedRows.filter((record) => record.status === 'PRESENT').length;
  // A missing row for a recorded eligible day breaks the sequence: it is unknown,
  // never an inferred absence. Dates without a submitted register are absent here.
  let consecutiveAbsences = 0;
  for (const record of ordered.toReversed()) {
    if (record.status !== 'ABSENT') break;
    consecutiveAbsences += 1;
  }
  return { present, marked, rate: marked ? round((present / marked) * 100) : null, consecutiveAbsences };
}

export function performanceIndicators(examinations = []) {
  const complete = examinations.filter((point) => point.complete && point.percentage != null);
  const latest = complete.at(-1) ?? null;
  const previous = complete.length > 1 ? complete.at(-2) : null;
  return {
    comparableExaminations: complete.length,
    latestPercentage: latest?.percentage ?? null,
    previousPercentage: previous?.percentage ?? null,
    change: latest && previous ? round(Number(latest.percentage) - Number(previous.percentage)) : null,
    points: complete.slice(-8).map((point) => ({ examId: point.examId, percentage: point.percentage, status: point.status })),
  };
}

export function policyConfigured(policy) {
  return Boolean(policy?.version && policy?.rules && Object.keys(policy.rules).length);
}

export function observationsFor({ attendance, performance, policy, subjectId = null }) {
  if (!policyConfigured(policy)) return [];
  const rules = policy.rules;
  const observations = [];
  if (Number.isFinite(rules.attendanceRateBelow) && attendance.marked >= (rules.minimumMarkedDays ?? 1) && attendance.rate != null && attendance.rate < rules.attendanceRateBelow) {
    observations.push({ kind: 'ATTENDANCE_CONCERN', subjectId: null, evidence: { attendance } });
  }
  if (Number.isFinite(rules.consecutiveAbsencesAtLeast) && attendance.consecutiveAbsences >= rules.consecutiveAbsencesAtLeast) {
    observations.push({ kind: 'ATTENDANCE_CONCERN', subjectId: null, evidence: { attendance } });
  }
  if (subjectId && Number.isFinite(rules.performanceChangeAtMost) && performance.comparableExaminations >= (rules.minimumComparableExaminations ?? 2) && performance.change != null && performance.change <= rules.performanceChangeAtMost) {
    observations.push({ kind: 'PERFORMANCE_TREND', subjectId, evidence: { performance } });
  }
  return observations.filter((observation, index, all) => all.findIndex((item) => item.kind === observation.kind && item.subjectId === observation.subjectId) === index);
}

export function evidenceFingerprint({ scope, evidence, policyVersion, kind }) {
  const canonical = JSON.stringify({ scope, evidence, policyVersion, kind });
  return crypto.createHash('sha256').update(canonical).digest('hex');
}
