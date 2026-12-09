import { afterEach, expect, it, vi } from 'vitest';
import { createDurableAuthStorage } from '@/lib/auth/durable-auth-storage';
import { readApprovedDraft, saveApprovedDraft } from '@/lib/offline/portal-offline-custody';

afterEach(() => vi.unstubAllGlobals());

it('P35 preservation: acknowledges against the same resolved store when the global changes during a write', () => {
  const values = new Map<string, string>();
  const replacement = {
    getItem: () => null,
    setItem: () => undefined,
    removeItem: () => undefined,
  };
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
      vi.stubGlobal('localStorage', replacement);
    },
    removeItem: (key: string) => {
      values.delete(key);
      vi.stubGlobal('localStorage', replacement);
    },
  };
  vi.stubGlobal('localStorage', storage);
  const adapter = createDurableAuthStorage();
  expect(() => adapter.setItem('colorMode', 'dark')).not.toThrow();
  expect(storage.getItem('brightpath-color-mode')).toBe('dark');
  expect(adapter.getItem('colorMode')).toBeNull();
  vi.stubGlobal('localStorage', storage);
  expect(() => adapter.removeItem('colorMode')).not.toThrow();
  expect(storage.getItem('brightpath-color-mode')).toBeNull();
});

it('P35 preservation: retains caller-owned handling of an unencodable custody scope', () => {
  const scope = { principalId: '\ud800', tenantId: 't', organizationId: 's', workflowId: 'w' };
  const approvals = [{ workflowId: 'w', dataClass: 'form', maxAgeHours: 1 }];
  expect(saveApprovedDraft(scope, 'form', { field: 'value' }, 1, approvals)).toEqual({
    saved: false,
    reason: 'storage_unavailable',
  });
  expect(() => readApprovedDraft(scope, 'form', 1, approvals)).toThrow(URIError);
});
