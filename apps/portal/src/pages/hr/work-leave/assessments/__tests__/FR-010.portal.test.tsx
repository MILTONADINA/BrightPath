/**
 * FR-010 (BP-EMPLOYMENT-TIMESHEET-APPROVE-001), portal client: a timesheet is
 * a versioned record approved or corrected only by an explicit human call.
 * Every mutation carries intent_id and the same Idempotency-Key; approval and
 * correction carry the CAS expected_version; preparing never approves.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const post = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post: (...a: unknown[]) => post(...a), get: vi.fn() } }));

import {
  approveTimesheet,
  correctTimesheet,
  entryNeedsReview,
  prepareTimesheet,
} from '@/lib/api/work-leave/timesheets';

const SHEET = '11111111-1111-4111-8111-111111111111';
const INTENT = '22222222-2222-4222-8222-222222222222';

describe('FR-010 portal timesheet client', () => {
  beforeEach(() => post.mockReset());

  it('prepares with intent_id in the body and the same Idempotency-Key header', async () => {
    post.mockResolvedValue({ data: { id: SHEET, current_version: 1, state: 'PREPARED', entries: [] } });
    const res = await prepareTimesheet({ staff_id: SHEET, period_start: '2026-03-01', period_end: '2026-03-31' }, INTENT);
    expect(res.state).toBe('PREPARED');
    expect(post).toHaveBeenCalledTimes(1);
    const [path, body, config] = post.mock.calls[0];
    expect(path).toBe('/staff/timesheets');
    expect(body).toMatchObject({ intent_id: INTENT, staff_id: SHEET });
    expect(config).toEqual({ headers: { 'Idempotency-Key': INTENT } });
  });

  it('approves only through the explicit approve call, with expected_version and reviewed entries', async () => {
    post.mockResolvedValue({ data: { id: SHEET, version: 2, state: 'APPROVED' } });
    const res = await approveTimesheet(SHEET, { expected_version: 1, reviewed_entry_ids: [INTENT], reason: '  ok  ' }, INTENT);
    expect(res.version).toBe(2);
    const [path, body, config] = post.mock.calls[0];
    expect(path).toBe(`/staff/timesheets/${SHEET}/approve`);
    expect(body).toEqual({ expected_version: 1, reviewed_entry_ids: [INTENT], reason: 'ok', intent_id: INTENT });
    expect(config.headers['Idempotency-Key']).toBe(INTENT);
  });

  it('omits an empty approval note instead of sending an empty string', async () => {
    post.mockResolvedValue({ data: { id: SHEET, version: 2, state: 'APPROVED' } });
    await approveTimesheet(SHEET, { expected_version: 1, reviewed_entry_ids: [], reason: '   ' }, INTENT);
    expect(post.mock.calls[0][1]).not.toHaveProperty('reason');
  });

  it('corrects as a new linked version and carries the original observation ids unchanged', async () => {
    post.mockResolvedValue({ data: { id: SHEET, version: 3, state: 'APPROVED', corrects_version_id: INTENT } });
    await correctTimesheet(
      SHEET,
      { expected_version: 2, reason: 'Clock-out missed', entries: [{ work_date: '2026-03-02', minutes: 480, observation_ids: [INTENT] }] },
      INTENT,
    );
    const [path, body] = post.mock.calls[0];
    expect(path).toBe(`/staff/timesheets/${SHEET}/corrections`);
    expect(body).toEqual({
      expected_version: 2,
      reason: 'Clock-out missed',
      entries: [{ work_date: '2026-03-02', minutes: 480, observation_ids: [INTENT] }],
      intent_id: INTENT,
    });
  });

  it('marks disputed, unresolved and leave-overlap entries as needing review', () => {
    expect(entryNeedsReview({ entry_state: 'DISPUTED' })).toBe(true);
    expect(entryNeedsReview({ entry_state: 'UNRESOLVED' })).toBe(true);
    expect(entryNeedsReview({ entry_state: 'LEAVE_OVERLAP' })).toBe(true);
    expect(entryNeedsReview({ entry_state: 'OBSERVED' })).toBe(false);
    expect(entryNeedsReview({ entry_state: 'LEAVE' })).toBe(false);
  });

  it('never calls approve as a side effect of preparing', async () => {
    post.mockResolvedValue({ data: { id: SHEET, current_version: 1, state: 'PREPARED', entries: [] } });
    await prepareTimesheet({ staff_id: SHEET, period_start: '2026-03-01', period_end: '2026-03-02' }, INTENT);
    expect(post.mock.calls.every(([path]) => !String(path).includes('/approve'))).toBe(true);
  });
});
