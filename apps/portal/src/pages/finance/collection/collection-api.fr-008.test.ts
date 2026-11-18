/**
 * FR-008 (portal half): the collection screens consume the backend operation
 * vocabulary through backendApi only, with the spec API paths, bounded pages
 * and one intent_id bound to the Idempotency-Key of every mutation. No file
 * in this directory calls Supabase or turns money into a float.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const http = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
}));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: http }));

import * as api from './collection-api';

beforeEach(() => {
  Object.values(http).forEach((fn) => fn.mockReset().mockResolvedValue({ data: {} }));
});

describe('FR-008 collection API projection', () => {
  it('uses the spec API table paths', async () => {
    await api.publishFeeDraft('i1', 'd/1', 2);
    await api.issueObligationBatch('i2', 'v1');
    await api.allocateSettlement('i3', 's1', { obligation_id: 'o1', amount: '10.00', currency: 'NGN' });
    await api.reconcileIntent('i4', 'p1');
    const posted = http.post.mock.calls.map((c) => c[0]);
    expect(posted).toEqual([
      '/finance/fee-policy-drafts/d%2F1/publish',
      '/finance/obligation-batches',
      '/finance/settlements/s1/allocations',
      '/payments/intents/p1/reconcile',
    ]);
  });

  it('binds the body intent_id to the Idempotency-Key header on every mutation', async () => {
    await api.createFeeDraft('a', { name: 'n', period: 'p', cohort: 'c', currency: 'GHS', amount: '1', due_rule: 'r' });
    await api.updateFeeDraft('b', 'd1', 4, { name: 'n', period: 'p', cohort: 'c', currency: 'GHS', amount: '1', due_rule: 'r' });
    await api.publishFeeDraft('c', 'd1', 4);
    await api.issueObligationBatch('d', 'v1');
    await api.allocateSettlement('e', 's1', { obligation_id: 'o1', amount: '1', currency: 'GHS' });
    await api.reconcileIntent('f', 'p1');
    const calls = [...http.post.mock.calls, ...http.patch.mock.calls];
    expect(calls).toHaveLength(6);
    for (const [, body, config] of calls) {
      expect(body.intent_id).toBeTruthy();
      expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    }
    expect(http.patch.mock.calls[0][1].expected_version).toBe(4);
  });

  it('sends money as the exact decimal string with its currency', async () => {
    await api.allocateSettlement('e', 's1', { obligation_id: 'o1', amount: '1234567890123.45', currency: 'XOF' });
    const body = http.post.mock.calls[0][1];
    expect(body.amount).toBe('1234567890123.45');
    expect(typeof body.amount).toBe('string');
    expect(body.currency).toBe('XOF');
  });

  it('requests bounded pages (at most 100) and only indeterminate intents', async () => {
    await api.listFeeDrafts(null);
    await api.listIndeterminateIntents('cur');
    const [, draftCfg] = http.get.mock.calls[0];
    const [path, intentCfg] = http.get.mock.calls[1];
    expect(draftCfg.params.limit).toBeLessThanOrEqual(100);
    expect(path).toBe('/payments/intents');
    expect(intentCfg.params).toEqual({ limit: api.COLLECTION_PAGE_LIMIT, cursor: 'cur', state: 'indeterminate' });
  });

  it('exposes no initiate, pay or retry-charge call', () => {
    const names = Object.keys(api).join(' ').toLowerCase();
    expect(names).not.toMatch(/initiate|charge|pay(?!ment)|retry/);
    expect(JSON.stringify(api.COLLECTION_PATHS.intents)).not.toContain('initiate');
  });

  it('no source file in the collection directory calls Supabase or parses money as a float', () => {
    const sources = import.meta.glob(['./*.ts', './*.tsx', '!./*.test.ts', '!./*.test.tsx'], {
      query: '?raw',
      import: 'default',
      eager: true,
    }) as Record<string, string>;
    expect(Object.keys(sources).length).toBeGreaterThan(5);
    for (const [file, text] of Object.entries(sources)) {
      expect({ file, supabase: /supabase/i.test(text) }).toEqual({ file, supabase: false });
      expect({ file, float: /parseFloat|Number\(|toFixed\(/.test(text) }).toEqual({ file, float: false });
      expect({ file, storage: /localStorage|indexedDB|sessionStorage/.test(text) }).toEqual({ file, storage: false });
    }
  });
});
