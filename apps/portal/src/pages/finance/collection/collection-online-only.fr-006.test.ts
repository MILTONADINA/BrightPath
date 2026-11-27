// INV-VERIFY-024-TOPOLOGY: Entry point main.tsx wiring registers no service worker, only unregisters old ones.
// INV-VERIFY-024-CLASS: Walks every public asset and asserts none installs a fetch handler, writes Cache Storage or names a collection path.
/**
 * FR-006 / FR-013 (BP-GLOBAL-AC-005): finance collection is online-only. The
 * portal queues, caches and replays nothing for it; while offline nothing is
 * sent; a lost response is re-sent online only, under the same intent; an
 * unknown outcome stays indeterminate; and no service worker caches /finance
 * or /payments.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const http = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
}));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: http }));

import * as api from './collection-api';
import {
  COLLECTION_LOST_RESPONSE_RESENDS,
  CollectionOfflineError,
  classifyCollectionFailure,
  collectionMutation,
  collectionOfflineFailure,
  collectionRead,
  isCollectionPath,
  isLostResponse,
} from './collection-online-only';

const lost = () => Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' });
const answered = (status: number) =>
  Object.assign(new Error(`HTTP ${status}`), { response: { status, data: { code: 'X' }, headers: {} } });

let online = true;
let onlineSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  online = true;
  onlineSpy = vi.spyOn(navigator, 'onLine', 'get').mockImplementation(() => online);
  Object.values(http).forEach((fn) => fn.mockReset().mockResolvedValue({ data: {} }));
});

afterEach(() => {
  onlineSpy.mockRestore();
  vi.useRealTimers();
});

const UUID = '3f1c9a2e-8b4d-4f6a-9c1e-2d5b7a8c0e11';
const ALLOCATION = { currency: 'GHS', lines: [{ obligation_id: UUID, amount: '10.00' }] };
const DRAFT = {
  name: 'n',
  academic_year_id: UUID,
  cohort_all_grades: true,
  currency: 'GHS',
  due_rule: 'day_of_month' as const,
  due_offset: 5,
  discount_precedence: ['sibling'],
  fee_structure_ids: [UUID],
};
const DRAFT_EDIT = { name: 'n', currency: 'GHS' };

const everyCall: Array<[string, () => Promise<unknown>]> = [
  ['listFeePolicies', () => api.listFeePolicies(null)],
  ['listPublishedVersions', () => api.listPublishedVersions(UUID, null)],
  ['createFeeDraft', () => api.createFeeDraft('i', DRAFT)],
  ['updateFeeDraft', () => api.updateFeeDraft('i', 'd', 1, DRAFT_EDIT)],
  ['publishFeeDraft', () => api.publishFeeDraft('i', 'd', 1)],
  ['getFeePolicy', () => api.getFeePolicy('v')],
  ['issueObligationBatch', () => api.issueObligationBatch('i', 'v')],
  ['resumeObligationBatch', () => api.resumeObligationBatch('i', 'b')],
  ['getObligationBatch', () => api.getObligationBatch('b')],
  ['listObligationItems', () => api.listObligationItems('b', null)],
  ['getSettlement', () => api.getSettlement('s')],
  ['listSettlementAllocations', () => api.listSettlementAllocations('s', null)],
  ['allocateSettlement', () => api.allocateSettlement('i', 's', ALLOCATION)],
  ['listIndeterminateIntents', () => api.listIndeterminateIntents(null)],
  ['reconcileIntent', () => api.reconcileIntent('i', 'p')],
  ['requestWaiver', () => api.requestWaiver('i', { invoice_id: 'inv', amount: '1.00', currency: 'GHS', reason: 'r', policy_reference: 'p' })],
  ['listDisputes', () => api.listDisputes(null)],
  ['openDispute', () => api.openDispute('i', { payment_id: 'pay', amount: '1.00', currency: 'GHS', reason: 'r' })],
  ['resolveDispute', () => api.resolveDispute('i', 'disp', { outcome: 'upheld', reason: 'r', expected_version: 1 })],
  ['listRefunds', () => api.listRefunds(null)],
  ['listLearnerOutstandingInvoices', () => api.listLearnerOutstandingInvoices('st')],
];

describe('FR-006 offline: nothing is sent, queued or replayed', () => {
  it.each(everyCall)('%s refuses before any request while offline', async (_name, call) => {
    online = false;
    await expect(call()).rejects.toBeInstanceOf(CollectionOfflineError);
    expect(http.get).not.toHaveBeenCalled();
    expect(http.post).not.toHaveBeenCalled();
    expect(http.patch).not.toHaveBeenCalled();
  });

  it('replays nothing when the connection comes back', async () => {
    online = false;
    await expect(api.allocateSettlement('i', 's', ALLOCATION)).rejects.toBeInstanceOf(CollectionOfflineError);
    online = true;
    window.dispatchEvent(new Event('online'));
    await new Promise((r) => setTimeout(r, 0));
    expect(http.post).not.toHaveBeenCalled();
  });

  it('shows the offline state, not an indeterminate one, for a refused mutation', () => {
    expect(classifyCollectionFailure(new CollectionOfflineError(), { mutation: true, online: false }).kind).toBe('offline');
    expect(collectionOfflineFailure().kind).toBe('offline');
    expect(new CollectionOfflineError().sent).toBe(false);
  });

  it('every exported call is covered by the offline check above', () => {
    const functions = Object.entries(api)
      .filter(([, v]) => typeof v === 'function')
      .map(([k]) => k)
      .sort();
    expect(functions).toEqual(everyCall.map(([n]) => n).sort());
  });
});

describe('FR-006 lost response: same intent, online only, bounded', () => {
  it('re-sends a lost mutation response under the same intent and header', async () => {
    vi.useFakeTimers();
    http.post.mockRejectedValueOnce(lost()).mockResolvedValueOnce({ data: { id: 'alloc-1' } });
    const pending = api.allocateSettlement('intent-7', 's1', ALLOCATION);
    await vi.runAllTimersAsync();
    await expect(pending).resolves.toEqual({ id: 'alloc-1' });
    expect(http.post).toHaveBeenCalledTimes(2);
    for (const [, body, config] of http.post.mock.calls) {
      expect(body.intent_id).toBe('intent-7');
      expect(config.headers['Idempotency-Key']).toBe('intent-7');
    }
    expect(http.post.mock.calls[0]).toEqual(http.post.mock.calls[1]);
  });

  it('stops after the bounded resends and the outcome stays indeterminate', async () => {
    vi.useFakeTimers();
    http.post.mockRejectedValue(lost());
    const pending = api.reconcileIntent('intent-8', 'p1');
    const settled = pending.catch((e: unknown) => e);
    await vi.runAllTimersAsync();
    const error = await settled;
    expect(http.post).toHaveBeenCalledTimes(1 + COLLECTION_LOST_RESPONSE_RESENDS);
    expect(classifyCollectionFailure(error, { mutation: true, online: true }).kind).toBe('indeterminate');
  });

  it('never re-sends after going offline; the intent is not kept for later', async () => {
    const send = vi.fn().mockImplementation(async () => {
      online = false;
      throw lost();
    });
    const error = await collectionMutation('intent-9', send, { wait: async () => undefined }).catch((e: unknown) => e);
    expect(send).toHaveBeenCalledTimes(1);
    expect(classifyCollectionFailure(error, { mutation: true, online: false }).kind).toBe('indeterminate');
    online = true;
    window.dispatchEvent(new Event('online'));
    await new Promise((r) => setTimeout(r, 0));
    expect(send).toHaveBeenCalledTimes(1);
  });

  it.each([400, 403, 404, 409, 422, 429, 500, 503])('does not re-send when the server answered %i', async (status) => {
    const send = vi.fn().mockRejectedValue(answered(status));
    await expect(collectionMutation('intent-a', send, { wait: async () => undefined })).rejects.toBeTruthy();
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('never re-sends a read (reads are not effects and are not cached)', async () => {
    const send = vi.fn().mockRejectedValue(lost());
    await expect(collectionRead(send)).rejects.toBeTruthy();
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('refuses a mutation without an intent id', async () => {
    await expect(collectionMutation('', vi.fn())).rejects.toThrow();
  });

  it('distinguishes a lost response from an answered one', () => {
    expect(isLostResponse(lost())).toBe(true);
    expect(isLostResponse(answered(500))).toBe(false);
    expect(isLostResponse(new CollectionOfflineError())).toBe(false);
  });

  it('knows the online-only path prefixes', () => {
    expect(isCollectionPath('/finance/settlements/s1/allocations')).toBe(true);
    expect(isCollectionPath('/payments/intents')).toBe(true);
    expect(isCollectionPath('/students')).toBe(false);
  });
});

describe('FR-006 nothing is cached: collection sources and service worker config', () => {
  const portalRoot = path.resolve(__dirname, '../../../..');

  it('no collection source touches a cache, a service worker or browser storage', () => {
    const sources = import.meta.glob(['./*.ts', './*.tsx', '!./*.test.ts', '!./*.test.tsx'], {
      query: '?raw',
      import: 'default',
      eager: true,
    }) as Record<string, string>;
    expect(Object.keys(sources)).toContain('./collection-online-only.ts');
    const forbidden = /\bcaches\b|CacheStorage|serviceWorker|indexedDB|IDBFactory|localStorage|sessionStorage|navigator\.storage|BackgroundSync|sync\.register/;
    for (const [file, text] of Object.entries(sources)) {
      expect({ file, hit: forbidden.exec(text)?.[0] ?? null }).toEqual({ file, hit: null });
    }
  });

  it('the portal build has no PWA plugin, workbox or runtime caching', () => {
    const vite = readFileSync(path.join(portalRoot, 'vite.config.ts'), 'utf8');
    const code = vite.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(code).not.toMatch(/VitePWA|vite-plugin-pwa|workbox|runtimeCaching|generateSW|injectManifest/);
  });

  it('no shipped script registers a worker, handles fetch or caches /finance or /payments', () => {
    const publicDir = path.join(portalRoot, 'public');
    const walk = (dir: string): string[] =>
      readdirSync(dir).flatMap((n) => {
        const full = path.join(dir, n);
        return statSync(full).isDirectory() ? walk(full) : [full];
      });
    expect(existsSync(path.join(publicDir, 'service-worker.js'))).toBe(false);
    expect(existsSync(path.join(publicDir, 'sw.js'))).toBe(false);
    for (const file of walk(publicDir).filter((f) => /\.(?:[cm]?js|json|html)$/i.test(f))) {
      const text = readFileSync(file, 'utf8');
      const rel = path.relative(publicDir, file);
      expect({ rel, fetchHandler: /addEventListener\(\s*['"]fetch['"]|onfetch\s*=/.test(text) }).toEqual({ rel, fetchHandler: false });
      expect({ rel, cachePut: /caches\.open|cache\.put|cache\.add/.test(text) }).toEqual({ rel, cachePut: false });
      expect({ rel, collectionPath: /\/api\/v1\/(?:finance|payments)|['"`]\/(?:finance|payments)\//.test(text) }).toEqual({ rel, collectionPath: false });
    }
  });

  it('the app entry registers no service worker (it only unregisters old ones)', () => {
    const main = readFileSync(path.join(portalRoot, 'src/main.tsx'), 'utf8');
    expect(main).not.toMatch(/serviceWorker\s*\.\s*register\s*\(/);
  });
});
