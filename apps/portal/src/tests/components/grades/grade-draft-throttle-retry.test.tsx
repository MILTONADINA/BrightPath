import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GradeVersionView } from '@/lib/api/academic-publication/grade-drafts';

/**
 * Local staging: the teacher's 10th grade-draft save was answered 429
 * `Retry-After-short` because the portal had spent the per-user short-window
 * throttle on /auth/roles, and the row said "The draft was not saved".
 *
 * The PUT is safe to repeat (one `intent_id` in the body and as the
 * Idempotency-Key, one `base_version`), so a short 429 is retried once after
 * the stated seconds. A second 429 still shows the honest error.
 */
const api = vi.hoisted(() => ({ put: vi.fn(), get: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

import { useGradeDraftCells } from '@/components/grades/lifecycle-entry/use-grade-draft-cells';

const A = '11111111-1111-4111-8111-111111111111';
const L1 = '22222222-2222-4222-8222-222222222222';

function version(over: Partial<GradeVersionView> = {}): GradeVersionView {
  return {
    id: 'v', assessment_id: A, learner_id: L1, version: 2, state: 'DRAFT', source: 'PORTAL',
    value: '40', value_status: 'ENTERED', max_value: '50', base_version: 1,
    supersedes_version_id: null, correction_of_version_id: null, appeal_id: null, reason: null,
    acted_by: 'u1', acted_at: '2026-11-01T00:00:00.000Z', ...over,
  };
}

function throttled(): Error {
  return Object.assign(new Error('Request failed with status code 429'), {
    response: {
      status: 429,
      headers: { 'retry-after-short': '1' },
      data: { error: { code: 'ABUSE.BUDGET.EXCEEDED' } },
    },
  });
}

function renderCells() {
  const onVersion = vi.fn();
  const hook = renderHook(() =>
    useGradeDraftCells({
      assessmentId: A,
      maxValue: '50',
      current: () => version({ version: 1, value: null, value_status: 'NOT_ENTERED' }),
      onVersion,
      onAssignmentLost: vi.fn(),
    }),
  );
  return { hook, onVersion };
}

describe('grade draft save: a short-window 429 is retried once', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('retries the same intent once and shows the draft as saved', async () => {
    api.put.mockRejectedValueOnce(throttled()).mockResolvedValueOnce({ data: version() });
    const { hook, onVersion } = renderCells();

    act(() => hook.result.current.edit(L1, '40'));
    let save!: Promise<void>;
    act(() => {
      save = hook.result.current.save(L1);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(999);
    });
    expect(api.put).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
      await save;
    });

    expect(api.put).toHaveBeenCalledTimes(2);
    // The retry is the SAME authored intent, not a second version.
    const [firstUrl, firstBody, firstConfig] = api.put.mock.calls[0];
    const [secondUrl, secondBody, secondConfig] = api.put.mock.calls[1];
    expect(secondUrl).toBe(firstUrl);
    expect(secondBody).toEqual(firstBody);
    expect(secondConfig.headers['Idempotency-Key']).toBe(firstConfig.headers['Idempotency-Key']);
    expect(onVersion).toHaveBeenCalledWith(expect.objectContaining({ version: 2 }));
    expect(hook.result.current.cellOf(L1).status).toBe('saved');
    expect(hook.result.current.cellOf(L1).error).toBeNull();
  });

  it('a second 429 shows the error and keeps the entry', async () => {
    api.put.mockRejectedValue(throttled());
    const { hook, onVersion } = renderCells();

    act(() => hook.result.current.edit(L1, '40'));
    let save!: Promise<void>;
    act(() => {
      save = hook.result.current.save(L1);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
      await save;
    });

    expect(api.put).toHaveBeenCalledTimes(2);
    expect(onVersion).not.toHaveBeenCalled();
    const cell = hook.result.current.cellOf(L1);
    expect(cell.status).toBe('error');
    expect(cell.error).toBe('The draft was not saved. Your entry is kept.');
    // The typed value is never discarded by an error.
    expect(cell.input).toBe('40');
  });
});
