/**
 * FR-006 (BP-GLOBAL-AC-005): feature 22 is online-only. The portal queues, caches and
 * replays nothing for it, every mutation sends a fresh Idempotency-Key per intent (equal to
 * the body intent_id), and a lost response is retried online under the SAME key.
 *
 * Written by the coder, not yet run (owner order 2026-11-10: tests run after the platform
 * is coded).
 */
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const post = vi.fn();
const get = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post: (...a: unknown[]) => post(...a), get: (...a: unknown[]) => get(...a) } }));

import { recordProgressionDecision, resumeProgressionBatch, type ProgressionDecisionBody } from '@/lib/api/learner-membership/progression';
import { openTransfer } from '@/lib/api/learner-membership/transfers';
import { createBatchIntentKeeper } from '../progression-intent';
import { useProgressionAction } from '../progression/useProgressionRequest';
import { useIntentAction } from '../transfers/useTransferRequest';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const networkLoss = () => Object.assign(new Error('Network Error'), { request: {} });
const answered = (status: number, code: string) => ({ response: { status, data: { error: { code } }, headers: {} } });

const decisionBody: ProgressionDecisionBody = {
  kind: 'promote',
  learner_id: '11111111-1111-4111-8111-111111111111',
  source_membership_id: '22222222-2222-4222-8222-222222222222',
  policy_version_id: '33333333-3333-4333-8333-333333333333',
  evidence: { snapshot_ref: 'snap-1', components: [{ key: 'term.results', state: 'approved', version_ref: 'v1' }] },
  reason: 'Met the published criteria',
  effective_from: '2027-01-10',
  target_cohort_id: '44444444-4444-4444-8444-444444444444',
  notice_ref: 'notice-1',
  appeal_ref: 'appeal-1',
  apply_mode: 'immediate',
};
const decisionWire = {
  id: '55555555-5555-4555-8555-555555555555', learner_id: decisionBody.learner_id, kind: 'promote', status: 'effective',
  policy_version_id: decisionBody.policy_version_id, evidence_snapshot_ref: 'snap-1', effective_from: '2027-01-10',
  target_cohort_id: decisionBody.target_cohort_id, source_membership_id: decisionBody.source_membership_id, effect_id: null,
  notice_ref: 'notice-1', appeal_ref: 'appeal-1', reason: null, created_at: '2027-01-01T00:00:00Z',
};

function keyOf(call: unknown[]): string {
  return ((call[2] as { headers: Record<string, string> }).headers)['Idempotency-Key'];
}
function intentOf(call: unknown[]): string {
  return (call[1] as { intent_id: string }).intent_id;
}

beforeEach(() => {
  post.mockReset();
  get.mockReset();
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
});
afterEach(() => vi.restoreAllMocks());

describe('FR-006 Idempotency-Key per intent', () => {
  it('sends the intent id as both the Idempotency-Key header and the body intent_id', async () => {
    post.mockResolvedValue({ data: decisionWire });
    await recordProgressionDecision(decisionBody, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
    expect(keyOf(post.mock.calls[0])).toBe('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
    expect(intentOf(post.mock.calls[0])).toBe('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
  });

  it('mints a fresh key for each new intent', async () => {
    post.mockResolvedValue({ data: decisionWire });
    const { result } = renderHook(() => useProgressionAction(recordProgressionDecision));
    await act(() => result.current.submit(decisionBody));
    await act(() => result.current.submit({ ...decisionBody, reason: 'A second, separate decision' }));
    const [first, second] = post.mock.calls.map(keyOf);
    expect(first).toMatch(UUID);
    expect(second).toMatch(UUID);
    expect(second).not.toBe(first);
  });

  it('retries a lost response online under the SAME key and the same payload', async () => {
    post.mockRejectedValueOnce(networkLoss()).mockResolvedValueOnce({ data: decisionWire });
    const { result } = renderHook(() => useProgressionAction(recordProgressionDecision));
    await act(() => result.current.submit(decisionBody));
    expect(result.current.locked).toBe(true);
    expect(result.current.failure?.kind).toBe('unknown_outcome');
    // An edited submit while held still resends the held request unchanged.
    await act(() => result.current.submit({ ...decisionBody, reason: 'edited after the loss' }));
    expect(post).toHaveBeenCalledTimes(2);
    expect(keyOf(post.mock.calls[1])).toBe(keyOf(post.mock.calls[0]));
    expect((post.mock.calls[1][1] as { reason: string }).reason).toBe(decisionBody.reason);
    expect(result.current.status).toBe('succeeded');
  });

  it('treats a server fault after the request left as unknown and keeps the key', async () => {
    post.mockRejectedValueOnce(answered(503, 'INTERNAL')).mockResolvedValueOnce({ data: { id: 'b', status: 'completed', items: [], counts: {}, invoices_created: 0 } });
    const send = (body: { batch_id: string }, id: string) => resumeProgressionBatch(body.batch_id, id);
    const { result } = renderHook(() => useProgressionAction(send));
    await act(() => result.current.submit({ batch_id: 'b' }));
    await act(() => result.current.retry());
    expect(keyOf(post.mock.calls[1])).toBe(keyOf(post.mock.calls[0]));
  });

  it('starts a new intent after an answered refusal', async () => {
    post.mockRejectedValueOnce(answered(409, 'PROGRESSION.TRANSITION.CONFLICT')).mockResolvedValueOnce({ data: decisionWire });
    const { result } = renderHook(() => useProgressionAction(recordProgressionDecision));
    await act(() => result.current.submit(decisionBody));
    expect(result.current.locked).toBe(false);
    expect(result.current.failure?.kind).toBe('conflict');
    await act(() => result.current.submit(decisionBody));
    expect(keyOf(post.mock.calls[1])).not.toBe(keyOf(post.mock.calls[0]));
  });

  it('transfer stages follow the same rule: same key after a lost response', async () => {
    const saga = { id: 't', direction: 'in', state: 'requested', completed: false, learner_id: null, counterpart_ref: 'x', created_at: 'now' };
    post.mockRejectedValueOnce(networkLoss()).mockResolvedValueOnce({ data: saga });
    const { result } = renderHook(() => useIntentAction(openTransfer));
    await act(() => result.current.submit({ direction: 'in', counterpart_ref: 'school-9' }));
    await act(() => result.current.retry());
    expect(keyOf(post.mock.calls[1])).toBe(keyOf(post.mock.calls[0]));
    expect(intentOf(post.mock.calls[1])).toBe(keyOf(post.mock.calls[0]));
  });

  it('keeps each batch item identity stable while the outcome is unknown', () => {
    let n = 0;
    const keeper = createBatchIntentKeeper(() => `id-${++n}`);
    const first = keeper.intentsFor(['d1', 'd2']);
    const again = keeper.intentsFor(['d1', 'd2']);
    expect(again).toEqual(first);
    keeper.settle();
    expect(keeper.intentsFor(['d1']).items[0].item_intent_id).not.toBe(first.items[0].item_intent_id);
  });
});

describe('FR-006 nothing is queued, cached, stored or replayed', () => {
  it('sends nothing while offline and holds nothing to replay on reconnect', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const { result } = renderHook(() => useProgressionAction(recordProgressionDecision));
    await act(() => result.current.submit(decisionBody));
    expect(post).not.toHaveBeenCalled();
    expect(result.current.failure?.kind).toBe('offline');
    expect(result.current.locked).toBe(false);
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    await act(async () => { window.dispatchEvent(new Event('online')); });
    expect(post).not.toHaveBeenCalled();
  });

  it('writes nothing to web storage during a lost-response cycle', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    post.mockRejectedValueOnce(networkLoss()).mockResolvedValueOnce({ data: decisionWire });
    const { result } = renderHook(() => useProgressionAction(recordProgressionDecision));
    await act(() => result.current.submit(decisionBody));
    await act(() => result.current.retry());
    expect(setItem).not.toHaveBeenCalled();
  });

  it('feature 22 portal source uses no storage, IndexedDB, cache or service worker API', () => {
    const sources = {
      ...import.meta.glob(['../**/*.{ts,tsx}', '!../**/__tests__/**'], { query: '?raw', import: 'default', eager: true }),
      ...import.meta.glob('../../../lib/api/learner-membership/*.ts', { query: '?raw', import: 'default', eager: true }),
    } as Record<string, string>;
    expect(Object.keys(sources).length).toBeGreaterThan(20);
    const forbidden = /\b(localStorage|sessionStorage|indexedDB|caches)\s*\.|navigator\s*\.\s*serviceWorker|\bBackgroundSync\b|\bsyncManager\b|offline[-_]?queue|\bqueueMutation\b/i;
    const offenders = Object.entries(sources).filter(([, text]) => forbidden.test(text)).map(([file]) => file);
    expect(offenders).toEqual([]);
  });
});
