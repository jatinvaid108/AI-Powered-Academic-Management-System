import { describe, expect, it } from 'vitest';
import { effectiveAssignmentDateRanges } from '../src/modules/academic/teacherAssignment.authorization.js';

const assignment = (startDate, endDateExclusive) => ({ startDate, endDateExclusive });

describe('effective teacher assignment attendance windows', () => {
  it('intersects requested history with each effective assignment and unions multiple periods', () => {
    expect(effectiveAssignmentDateRanges(
      [assignment('2026-04-01', '2026-09-01'), assignment('2026-08-01', null)],
      { fromDate: '2026-03-01', toDate: '2026-10-01' },
    )).toEqual([
      { dateKey: { $gte: '2026-04-01', $lte: '2026-10-01', $lt: '2026-09-01' } },
      { dateKey: { $gte: '2026-08-01', $lte: '2026-10-01' } },
    ]);
  });

  it('returns no readable history when the requested range does not overlap an assignment', () => {
    expect(effectiveAssignmentDateRanges(
      [assignment('2026-04-01', '2026-06-01')],
      { fromDate: '2026-07-01', toDate: '2026-08-01' },
    )).toEqual([]);
    expect(effectiveAssignmentDateRanges(
      [assignment('2026-09-01', null)],
      { fromDate: '2026-08-01', toDate: '2026-08-31' },
    )).toEqual([]);
  });
});
