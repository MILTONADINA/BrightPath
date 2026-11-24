/**
 * Feature 27 row proofs for the portal boundary
 * (BP-PORTAL-OFFLINE-BOUNDARY-001, FR-006 and FR-007).
 *
 * FR-006: offline behaviour is limited to an approved read projection or
 * retained draft; a workflow with no custody approval persists no business
 * data in IndexedDB, localStorage, Cache Storage or service-worker state.
 * FR-007: an approved draft is labelled local to this device, bound to one
 * principal, tenant and leaf school, purged on sign-out and revocation, and
 * never replayed; submission is a new online action through the BFF.
 *
 * Every case drives the real module or hook; nothing is re-implemented here.
 * Owner decision O-27-2 keeps the production approval list empty, so the
 * default path is deny-by-default and the approved-draft cases inject the
 * test-only approval through the documented option.
 */
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  PORTAL_CUSTODY_APPROVALS,
  draftKey,
  mayPersistLocally,
  purgeCustodyDrafts,
  readApprovedDraft,
  saveApprovedDraft,
  type PortalCustodyApproval,
} from '@/lib/offline/portal-offline-custody';
import { useCustodyDraft } from '@/components/offline/useCustodyDraft';

const NOW = Date.UTC(2026, 10, 24, 12);
const scopeA = { principalId: 'p-a', tenantId: 't-1', organizationId: 'o-1', workflowId: 'notes-draft' };
const scopeB = { ...scopeA, principalId: 'p-b' };
const APPROVED: readonly PortalCustodyApproval[] = Object.freeze([
  { workflowId: 'notes-draft', dataClass: 'staff-note', maxAgeHours: 24 },
]);

const register = vi.fn();
const getRegistrations = vi.fn();
let idbOpen: ReturnType<typeof vi.fn>;
let cacheOpen: ReturnType<typeof vi.fn>;

function storageKeys(): string[] {
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key !== null) keys.push(key);
  }
  return keys;
}

beforeEach(() => {
  localStorage.clear();
  idbOpen = vi.fn();
  cacheOpen = vi.fn();
  register.mockReset();
  getRegistrations.mockReset().mockResolvedValue([]);
  vi.stubGlobal('indexedDB', { open: idbOpen, deleteDatabase: vi.fn() });
  vi.stubGlobal('caches', { open: cacheOpen, keys: vi.fn().mockResolvedValue([]), delete: vi.fn() });
  vi.stubGlobal('navigator', { onLine: false, serviceWorker: { register, getRegistrations } });
});

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('feature 27 BP-PORTAL-OFFLINE-BOUNDARY-001 FR-006', () => {
  it('feature 27 BP-PORTAL-OFFLINE-BOUNDARY-001 FR-006: a workflow without custody approval persists nothing in localStorage, IndexedDB, Cache Storage or service-worker state', async () => {
    expect(PORTAL_CUSTODY_APPROVALS).toEqual([]);
    expect(mayPersistLocally('notes-draft', 'staff-note')).toBe(false);

    const result = saveApprovedDraft(scopeA, 'staff-note', { body: 'learner note' }, NOW);

    expect(result).toEqual({ saved: false, reason: 'no_custody_approval' });
    expect(storageKeys()).toEqual([]);
    expect(idbOpen).not.toHaveBeenCalled();
    expect(cacheOpen).not.toHaveBeenCalled();
    expect(register).not.toHaveBeenCalled();
    expect(await getRegistrations()).toEqual([]);
  });

  it('feature 27 BP-PORTAL-OFFLINE-BOUNDARY-001 FR-006: an approved retained draft is the only thing written, and only as plain form fields', () => {
    expect(saveApprovedDraft(scopeA, 'staff-note', { body: 'approved note' }, NOW, APPROVED)).toEqual({
      saved: true,
      label: 'Saved on this device only',
    });

    expect(storageKeys()).toEqual([draftKey(scopeA)]);
    const stored = JSON.parse(localStorage.getItem(draftKey(scopeA)) ?? '{}');
    expect(stored).toMatchObject({
      principalId: 'p-a',
      tenantId: 't-1',
      organizationId: 'o-1',
      workflowId: 'notes-draft',
      dataClass: 'staff-note',
      fields: { body: 'approved note' },
    });
    expect(stored).not.toHaveProperty('headers');
    expect(stored).not.toHaveProperty('token');
    expect(idbOpen).not.toHaveBeenCalled();
    expect(cacheOpen).not.toHaveBeenCalled();
    expect(register).not.toHaveBeenCalled();
  });
});

describe('feature 27 BP-PORTAL-OFFLINE-BOUNDARY-001 FR-007', () => {
  it('feature 27 BP-PORTAL-OFFLINE-BOUNDARY-001 FR-007: an approved draft is labelled local and bound to one principal, tenant and leaf school', () => {
    expect(saveApprovedDraft(scopeA, 'staff-note', { body: 'a' }, NOW, APPROVED)).toEqual({
      saved: true,
      label: 'Saved on this device only',
    });
    expect(readApprovedDraft(scopeA, 'staff-note', NOW, APPROVED)).toEqual({ body: 'a' });

    // A value copied under another principal's key is not trusted and is purged.
    const foreign = { ...scopeA, principalId: 'p-b' };
    localStorage.setItem(
      draftKey(foreign),
      JSON.stringify({ ...scopeA, dataClass: 'staff-note', savedAt: NOW, fields: { body: 'a' } }),
    );
    expect(draftKey(foreign)).not.toBe(draftKey(scopeA));
    expect(readApprovedDraft(foreign, 'staff-note', NOW, APPROVED)).toBeNull();
    expect(localStorage.getItem(draftKey(foreign))).toBeNull();
    expect(readApprovedDraft({ ...scopeA, tenantId: 't-2' }, 'staff-note', NOW, APPROVED)).toBeNull();
    expect(readApprovedDraft({ ...scopeA, organizationId: 'o-2' }, 'staff-note', NOW, APPROVED)).toBeNull();
  });

  it('feature 27 BP-PORTAL-OFFLINE-BOUNDARY-001 FR-007: sign-out and revocation purge the draft, so a second principal sees nothing', () => {
    saveApprovedDraft(scopeA, 'staff-note', { body: 'a' }, NOW, APPROVED);
    saveApprovedDraft(scopeB, 'staff-note', { body: 'b' }, NOW, APPROVED);

    expect(purgeCustodyDrafts(undefined, APPROVED)).toBe(2);
    expect(storageKeys()).toEqual([]);

    saveApprovedDraft(scopeA, 'staff-note', { body: 'a' }, NOW, APPROVED);
    saveApprovedDraft(scopeB, 'staff-note', { body: 'b' }, NOW, APPROVED);
    expect(purgeCustodyDrafts(scopeB, APPROVED)).toBe(1);
    expect(readApprovedDraft(scopeB, 'staff-note', NOW, APPROVED)).toEqual({ body: 'b' });
    expect(readApprovedDraft(scopeA, 'staff-note', NOW, APPROVED)).toBeNull();

    // Revoked approval: every draft goes, including the signed-in principal's.
    expect(purgeCustodyDrafts(scopeB, [])).toBe(1);
    expect(storageKeys()).toEqual([]);
  });

  it('feature 27 BP-PORTAL-OFFLINE-BOUNDARY-001 FR-007: reconnect replays no mutation and each submission is a new online action with a fresh intent id', async () => {
    const action = vi.fn(async () => undefined);
    const newIntentId = vi.fn().mockReturnValueOnce('intent-1').mockReturnValueOnce('intent-2');
    let online = false;
    const { result } = renderHook(() =>
      useCustodyDraft(scopeA, 'staff-note', {
        approvals: APPROVED,
        clock: () => NOW,
        isOnline: () => online,
        newIntentId,
      }),
    );

    act(() => {
      expect(result.current.save({ note: 'first' })).toBe(true);
    });

    // The connection returns: the stored draft stays local and nothing is sent.
    online = true;
    await act(async () => {
      window.dispatchEvent(new Event('online'));
      await Promise.resolve();
    });
    expect(action).not.toHaveBeenCalled();
    expect(result.current.fields).toEqual({ note: 'first' });

    // Submitting while offline is refused; the draft is not posted or replayed.
    online = false;
    await act(async () => {
      await result.current.submit(action);
    });
    expect(action).not.toHaveBeenCalled();
    expect(storageKeys()).toEqual([draftKey(scopeA)]);

    // Online submission is one explicit BFF action with a fresh intent id.
    online = true;
    await act(async () => {
      await result.current.submit(action);
    });
    expect(action).toHaveBeenCalledTimes(1);
    expect(action).toHaveBeenCalledWith({ fields: { note: 'first' }, intentId: 'intent-1' });
    expect(storageKeys()).toEqual([]);

    act(() => {
      expect(result.current.save({ note: 'second' })).toBe(true);
    });
    await act(async () => {
      await result.current.submit(action);
    });
    expect(action).toHaveBeenLastCalledWith({ fields: { note: 'second' }, intentId: 'intent-2' });
    expect(newIntentId).toHaveBeenCalledTimes(2);
  });
});
