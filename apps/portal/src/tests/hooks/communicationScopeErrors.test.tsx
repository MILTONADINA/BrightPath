/**
 * CTO ruling 2 (BUG-06), hook level: the 403 -> defaults fallback is only for
 * the deliberate school-scoped refusal. A rejecting backend for anything else
 * (including a 403 for a tenant-wide admin) must reach the caller as isError,
 * never as silent defaults. The real fetchers run; only the HTTP client is
 * mocked, so a hook that swallowed errors would fail here.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError, AxiosHeaders } from 'axios';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get } }));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
    roles: [{ role: 'admin' }],
    hasRole: () => true,
  }),
}));
vi.mock('@/lib/authorization/checkPermissions', () => ({ requirePermission: vi.fn().mockResolvedValue(true) }));
vi.mock('@/lib/audit/auditLogger', () => ({ logAuditEvent: vi.fn().mockResolvedValue(undefined) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import {
  useCommunicationSettings,
  useCommunicationPermissions,
} from '@/hooks/useCommunicationPermissions';
import { useCommunicationSettings as useSchoolCommunicationSettings } from '@/hooks/useSchoolSettings';

const SCHOOL_SCOPED = 'Tenant-wide authority is required to administer communication settings';

const httpError = (status: number, message?: string) => {
  const config = { headers: new AxiosHeaders() };
  return new AxiosError('refused', String(status), config, undefined, {
    status,
    data: message ? { success: false, data: null, error: { code: 'FORBIDDEN', message } } : {},
    statusText: '',
    headers: {},
    config,
  });
};

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

const hooks = [
  ['useCommunicationSettings (communication)', useCommunicationSettings, null],
  ['useCommunicationPermissions (communication)', useCommunicationPermissions, []],
  ['useCommunicationSettings (school settings)', useSchoolCommunicationSettings, null],
] as const;

describe.each(hooks)('%s', (_name, useHook, defaults) => {
  beforeEach(() => {
    get.mockReset();
  });

  it('surfaces a 403 for a tenant-wide admin (not the school-scoped refusal) as isError', async () => {
    get.mockRejectedValue(httpError(403, 'Insufficient role'));
    const { result } = renderHook(() => useHook(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data).toBeUndefined();
  });

  it('surfaces a server fault as isError', async () => {
    get.mockRejectedValue(httpError(500));
    const { result } = renderHook(() => useHook(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
  });

  it('degrades only the deliberate school-scoped refusal to defaults, without an error', async () => {
    get.mockRejectedValue(httpError(403, SCHOOL_SCOPED));
    const { result } = renderHook(() => useHook(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.isError).toBe(false);
    expect(result.current.data).toEqual(defaults);
  });
});
