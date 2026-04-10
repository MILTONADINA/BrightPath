/**
 * Tests for lib/api/backend-client.ts
 *
 * backend-client.ts is a thin re-export of backendApi from backend-api-client.
 * We verify the re-export works and that the exported object is the real
 * backendApi instance (same reference).
 */

import { describe, it, expect, vi } from 'vitest';

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      refreshSession: vi.fn().mockResolvedValue({ data: { session: null } }),
    },
  },
}));

vi.mock('@/lib/config', () => ({
  getConfig: () => ({
    api: { timeout: 10000 },
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { warn: vi.fn(), error: vi.fn(), log: vi.fn() },
}));

vi.mock('sonner', () => ({
  toast: { error: vi.fn() },
}));

import { backendApi as backendApiFromClient } from '@/lib/api/backend-client';
import { backendApi as backendApiFromSource } from '@/lib/api/backend-api-client';

describe('api/backend-client', () => {
  it('exports backendApi', () => {
    expect(backendApiFromClient).toBeDefined();
  });

  it('re-exports the same backendApi instance as backend-api-client', () => {
    expect(backendApiFromClient).toBe(backendApiFromSource);
  });

  it('backendApi has HTTP method functions', () => {
    expect(typeof backendApiFromClient.get).toBe('function');
    expect(typeof backendApiFromClient.post).toBe('function');
    expect(typeof backendApiFromClient.patch).toBe('function');
    expect(typeof backendApiFromClient.delete).toBe('function');
    expect(typeof backendApiFromClient.put).toBe('function');
  });

  it('backendApi has interceptors', () => {
    expect(backendApiFromClient.interceptors).toBeDefined();
    expect(backendApiFromClient.interceptors.request).toBeDefined();
    expect(backendApiFromClient.interceptors.response).toBeDefined();
  });

  it('backendApi defaults include Content-Type header', () => {
    const headers = backendApiFromClient.defaults.headers as Record<string, unknown>;
    expect(headers['Content-Type']).toBe('application/json');
  });
});
