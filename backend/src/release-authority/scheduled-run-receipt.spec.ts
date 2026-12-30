import { SCHEDULED_CONTROL_PLANE_JOBS } from './scheduled-control-plane.catalogue';
import {
  scheduledOutcomeCounters,
  scheduledRunFact,
  scheduledRunIdentity,
} from './scheduled-run-receipt.helper';

it('gives each exact job and target a stable run id and a distinct indexed terminal id', () => {
  const job = SCHEDULED_CONTROL_PLANE_JOBS[0];
  const now = new Date('2026-12-12T12:00:10Z');
  const run = scheduledRunIdentity('practice-target-1', job, now);
  expect(
    scheduledRunIdentity(
      'practice-target-1',
      job,
      new Date('2026-12-12T12:00:59Z'),
    ),
  ).toEqual(run);
  expect(run.id).toMatch(
    /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/,
  );
  expect(run.terminalId).not.toBe(run.id);
  expect(scheduledRunIdentity('practice-target-2', job, now).id).not.toBe(
    run.id,
  );
  expect(
    scheduledRunIdentity(
      'practice-target-1',
      SCHEDULED_CONTROL_PLANE_JOBS[1],
      now,
    ).id,
  ).not.toBe(run.id);
  expect(
    scheduledRunIdentity(
      'practice-target-1',
      job,
      new Date('2026-12-12T12:01:00Z'),
    ).id,
  ).not.toBe(run.id);
});

it('stores and exposes only the closed finite count projection, never protected ids or payloads', () => {
  expect(
    scheduledOutcomeCounters({
      processed: 3,
      failed: 0,
      disabled: false,
      bulkImports: { jobs: 1, rows: 2, remaining: 0, reconciliation: 0 },
      fences: [{ principal_id: 'principal-1' }],
      message: 'private-message',
      payload: { value: 1 },
      arbitrary_count: 99,
    }),
  ).toEqual({
    processed: 3,
    failed: 0,
    disabled: false,
    bulk_import_jobs: 1,
    bulk_import_rows: 2,
    bulk_import_remaining: 0,
    bulk_import_reconciliation: 0,
  });
  expect(
    scheduledOutcomeCounters({
      failed: -1,
      processed: Number.NaN,
      claimed: Number.POSITIVE_INFINITY,
      remaining: Number.MAX_SAFE_INTEGER + 1,
    }),
  ).toEqual({});
  expect(scheduledOutcomeCounters(null)).toEqual({});
});

it('projects the same counters on replay of a stored terminal fact', () => {
  const result = {
    processed: 3,
    bulkImports: { jobs: 1, rows: 2, remaining: 0, reconciliation: 0 },
  };
  const counters = scheduledOutcomeCounters(result);
  expect(scheduledOutcomeCounters(counters)).toEqual(counters);
  const job = SCHEDULED_CONTROL_PLANE_JOBS[0];
  expect(scheduledRunFact(job, 'run-1', 'SUCCEEDED', 'fact-1')).toMatchObject({
    id: 'fact-1',
    resource_id: 'run-1',
    actor_id: null,
    outcome_code: 'SUCCEEDED',
    details: { operation: job.operation, item_bound: job.bound },
  });
});
