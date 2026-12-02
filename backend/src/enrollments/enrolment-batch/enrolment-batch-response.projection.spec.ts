import { projectResponse } from '../../common/validation/response-projection';
import type { LearnerBatchRow } from '../learner-batch/learner-batch-scope.helper';
import {
  EnrolmentBatchSummaryDto,
  enrolmentBatchSummary,
} from './enrolment-batch-response.dto';

/**
 * BP-ENROLMENT-BATCH-001 / INV-VERIFY-078: the four summary routes project onto
 * EnrolmentBatchSummaryDto. The projection must keep every field the service
 * returns (a dropped counter would report a batch as empty) and must put the
 * calendar date on the wire as a date, whatever the caller hands it.
 */
const row: LearnerBatchRow = {
  id: '11111111-1111-4111-8111-111111111111',
  intent_id: '22222222-2222-4222-8222-222222222222',
  organization_id: '33333333-3333-4333-8333-333333333333',
  academic_year_id: null,
  operation: 'enrolment',
  cohort_version_id: '44444444-4444-4444-8444-444444444444',
  effective_from: new Date('2027-01-11T00:00:00.000Z'),
  state: 'validated',
  total_items: 3,
  next_item_index: 0,
  pending_count: 3,
  committed_count: 0,
  rejected_count: 0,
  conflicted_count: 0,
  indeterminate_count: 0,
  skipped_duplicate_count: 0,
  contract_version: 2,
} as LearnerBatchRow;

describe('BP-ENROLMENT-BATCH-001 summary projection', () => {
  it('keeps every field of the service summary, counters included', () => {
    const summary = enrolmentBatchSummary(row);
    expect(projectResponse(EnrolmentBatchSummaryDto, summary)).toEqual(summary);
    expect(Object.keys(summary).sort()).toEqual(
      [
        'batch_id',
        'cohort_version_id',
        'contract_version',
        'counts',
        'effective_from',
        'intent_id',
        'next_item_index',
        'operation',
        'organization_id',
        'state',
        'total_items',
      ].sort(),
    );
    expect(summary.counts.pending).toBe(3);
  });

  it('puts the effective date on the wire as a calendar date even from a stored Date', () => {
    const projected = projectResponse(EnrolmentBatchSummaryDto, {
      ...enrolmentBatchSummary(row),
      effective_from: row.effective_from,
    }) as { effective_from: unknown };
    expect(projected.effective_from).toBe('2027-01-11');
  });
});
