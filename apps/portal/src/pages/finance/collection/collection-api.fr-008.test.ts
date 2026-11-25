/**
 * FR-008 (portal half): the collection screens consume the backend operation
 * vocabulary through backendApi only, with the spec API paths, bounded pages
 * and one intent bound to the Idempotency-Key of every mutation. No file in
 * this directory calls Supabase or turns money into a float.
 *
 * The bodies and params asserted here are the ones the backend DTOs declare;
 * the global pipe runs with forbidNonWhitelisted, so `intent_id` appears in a
 * body only where that DTO declares it.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const http = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
}));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: http }));

import * as api from './collection-api';

const UUID = '3f1c9a2e-8b4d-4f6a-9c1e-2d5b7a8c0e11';

beforeEach(() => {
  Object.values(http).forEach((fn) => fn.mockReset().mockResolvedValue({ data: {} }));
});

describe('FR-008 collection API projection', () => {
  it('uses the declared API table paths', async () => {
    await api.publishFeeDraft('i1', 'd/1', 2);
    await api.issueObligationBatch('i2', 'v1');
    await api.resumeObligationBatch('i3', 'b1');
    await api.allocateSettlement('i4', 's1', { currency: 'NGN', lines: [{ obligation_id: UUID, amount: '10.00' }] });
    await api.reconcileIntent('i5', 'p1');
    await api.getFeePolicy('v/1');
    const posted = http.post.mock.calls.map((c) => c[0]);
    expect(posted).toEqual([
      '/finance/fee-policy-drafts/d%2F1/publish',
      '/finance/obligation-batches',
      '/finance/obligation-batches/b1/resume',
      '/finance/settlements/s1/allocations',
      '/payments/intents/p1/reconcile',
    ]);
    expect(http.get.mock.calls[0][0]).toBe('/finance/fee-policy-drafts/v%2F1');
  });

  it('FR-015: a draft create sends the declared fields and the intent in the header only', async () => {
    await api.createFeeDraft('intent-1', {
      name: 'Tuition',
      academic_year_id: UUID,
      cohort_all_grades: true,
      currency: 'KES',
      due_rule: 'day_of_month',
      due_offset: 10,
      discount_precedence: ['sibling'],
      fee_structure_ids: [UUID],
    });
    const [path, body, config] = http.post.mock.calls[0];
    expect(path).toBe('/finance/fee-policy-drafts');
    expect(body).toEqual({
      name: 'Tuition',
      academic_year_id: UUID,
      cohort_all_grades: true,
      currency: 'KES',
      due_rule: 'day_of_month',
      due_offset: 10,
      discount_precedence: ['sibling'],
      fee_structure_ids: [UUID],
    });
    expect(body).not.toHaveProperty('intent_id');
    expect(body).not.toHaveProperty('cohort_grade_level_id');
    expect(config.headers['Idempotency-Key']).toBe('intent-1');
  });

  it('FR-015: a draft edit sends expected_revision and never a scope field', async () => {
    await api.updateFeeDraft('intent-2', 'd1', 4, { name: 'Tuition', currency: 'KES' });
    const [path, body, config] = http.patch.mock.calls[0];
    expect(path).toBe('/finance/fee-policy-drafts/d1');
    expect(body).toEqual({ name: 'Tuition', currency: 'KES', expected_revision: 4 });
    expect(body).not.toHaveProperty('academic_year_id');
    expect(body).not.toHaveProperty('intent_id');
    expect(config.headers['Idempotency-Key']).toBe('intent-2');
  });

  it('FR-016: publish sends the draft revision it freezes', async () => {
    await api.publishFeeDraft('intent-3', 'd1', 4);
    const [path, body, config] = http.post.mock.calls[0];
    expect(path).toBe('/finance/fee-policy-drafts/d1/publish');
    expect(body).toEqual({ expected_revision: 4 });
    expect(body).not.toHaveProperty('expected_version');
    expect(config.headers['Idempotency-Key']).toBe('intent-3');
  });

  it('FR-019: obligation batch create names fee_policy_version_id and resume is its own route', async () => {
    await api.issueObligationBatch('intent-4', 'version-1');
    await api.resumeObligationBatch('intent-5', 'batch-1');
    const [createPath, createBody, createConfig] = http.post.mock.calls[0];
    const [resumePath, resumeBody, resumeConfig] = http.post.mock.calls[1];
    expect(createPath).toBe('/finance/obligation-batches');
    expect(createBody).toEqual({ intent_id: 'intent-4', fee_policy_version_id: 'version-1' });
    expect(createBody).not.toHaveProperty('fee_version_id');
    expect(createConfig.headers['Idempotency-Key']).toBe('intent-4');
    expect(resumePath).toBe('/finance/obligation-batches/batch-1/resume');
    expect(resumeBody).toEqual({ intent_id: 'intent-5' });
    expect(resumeConfig.headers['Idempotency-Key']).toBe('intent-5');
  });

  it('FR-022: allocation sends one currency and the actor’s explicit lines', async () => {
    const result = {
      allocations: [{ id: 'a1', settlement_id: 's1', obligation_id: UUID, kind: 'allocate', amount: '10.00', currency: 'GHS', intent_id: 'intent-6', cause_adjustment_id: null, created_at: '2026-11-10T08:00:00Z' }],
      settlement: { settlement_id: 's1', state: 'settled', is_settled: true, currency: 'GHS', amount: '50.00', allocated: '10.00', returned: '0.00', reserved: '0.00', unallocated: '40.00', allocation_policy: null },
      replayed: false,
    };
    http.post.mockResolvedValueOnce({ data: result });
    const allocation = { currency: 'GHS', lines: [{ obligation_id: UUID, amount: '10.00' }] };
    await expect(api.allocateSettlement('intent-6', 's1', allocation)).resolves.toEqual(result);
    const [path, body, config] = http.post.mock.calls[0];
    expect(path).toBe('/finance/settlements/s1/allocations');
    expect(body).toEqual({ ...allocation, intent_id: 'intent-6' });
    expect(body).not.toHaveProperty('obligation_id');
    expect(config.headers['Idempotency-Key']).toBe('intent-6');
  });

  it('FR-015: the fee-policy list pages with the declared `after` cursor and filters', async () => {
    await api.listFeePolicies('cur-1', { academic_year_id: UUID, status: 'published' });
    await api.listFeePolicies(null);
    const [path, first] = http.get.mock.calls[0];
    const [, second] = http.get.mock.calls[1];
    expect(path).toBe('/finance/fee-policy-drafts');
    expect(first.params).toEqual({
      limit: api.COLLECTION_PAGE_LIMIT,
      academic_year_id: UUID,
      status: 'published',
      after: 'cur-1',
    });
    expect(first.params).not.toHaveProperty('cursor');
    expect(second.params).toEqual({ limit: api.COLLECTION_PAGE_LIMIT });
  });

  it('FR-019: batch items use the numeric sequence cursor and the batch read sends no params', async () => {
    await api.getObligationBatch('b1');
    await api.listObligationItems('b1', 7);
    const [batchPath, batchConfig] = http.get.mock.calls[0];
    const [itemsPath, itemsConfig] = http.get.mock.calls[1];
    expect(batchPath).toBe('/finance/obligation-batches/b1');
    expect(batchConfig).toBeUndefined();
    expect(itemsPath).toBe('/finance/obligation-batches/b1/items');
    expect(itemsConfig.params).toEqual({ limit: api.COLLECTION_PAGE_LIMIT, cursor: 7 });
  });

  it('FR-015: the declared page and row are returned unchanged', async () => {
    const row = { id: 'd1', tenant_id: 't1', policy_id: 'd1', status: 'draft', revision: 2, version_no: null, organization_id: null, academic_year_id: UUID, name: 'Tuition', cohort_grade_level_id: null, cohort_all_grades: true, currency: 'KES', due_rule: 'day_of_month', due_offset: 10, discount_precedence: ['sibling'], fee_structure_ids: [UUID], lines: [], created_by: 'u1', updated_by: 'u1', published_by: null, published_at: null, created_at: '2026-11-01T00:00:00Z', updated_at: '2026-11-01T00:00:00Z' };
    const page = { data: [row], meta: { total: 1, limit: 25, hasMore: false, nextCursor: null } };
    http.get.mockResolvedValueOnce({ data: page });
    await expect(api.listFeePolicies(null)).resolves.toEqual(page);
  });

  it('FR-008: settlement and allocation reads hit the declared routes', async () => {
    await api.getSettlement('s1');
    await api.listSettlementAllocations('s1', 'cur-2');
    expect(http.get.mock.calls[0][0]).toBe('/finance/settlements/s1');
    const [path, config] = http.get.mock.calls[1];
    expect(path).toBe('/finance/settlements/s1/allocations');
    expect(config.params).toEqual({ limit: api.COLLECTION_PAGE_LIMIT, cursor: 'cur-2' });
  });

  it('requests bounded pages (at most 100) and only indeterminate intents', async () => {
    await api.listFeePolicies(null);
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
