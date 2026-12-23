/**
 * J070, feature 54 (Out of Scope, PROVISIONAL) and feature 26 FR-012: there is
 * no storage listing. Every call the storage API exports is published, and it
 * exports no listing.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isPublished, type PortalCall } from './published-call';

const calls: PortalCall[] = [];

vi.mock('@/lib/api/backendApi', () => {
  const record = (method: PortalCall['method']) => async (path: string) => {
    calls.push({ method, path });
    return { data: {} };
  };
  return {
    backendApi: { get: record('get'), post: record('post'), delete: record('delete') },
  };
});

import * as storage from '@/lib/api/storage';

const ARGUMENTS: Record<string, unknown[]> = {
  deleteFile: ['documents', 'a.pdf'],
  downloadFile: [{ reservationId: 'reservation-1' }],
  createSignedUrl: [{ reservationId: 'reservation-1' }],
};

const storageExports = Object.entries(storage).filter(([, value]) => typeof value === 'function');

describe('J070 storage: the storage API calls only published operations', () => {
  beforeEach(() => {
    calls.length = 0;
  });

  it('J070 AC1: every exported storage function calls a published method and path', async () => {
    for (const [name, fn] of storageExports) {
      const request = fn as (...args: unknown[]) => Promise<unknown>;
      await request(...(ARGUMENTS[name] ?? ['bucket', 'path']));
    }
    expect(calls.filter((call) => !isPublished(call))).toEqual([]);
  });

  it('J070 AC2: the storage API exports no listing', () => {
    expect(storageExports.map(([name]) => name).sort()).toEqual(Object.keys(ARGUMENTS).sort());
  });
});
