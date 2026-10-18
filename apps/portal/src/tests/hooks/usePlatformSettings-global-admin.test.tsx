import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'global-platform-admin', tenant_id: null },
  }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/api/platform', () => ({
  savePlatformSettingsValue: vi.fn().mockResolvedValue(undefined),
  testPlatformWebhook: vi.fn().mockResolvedValue({
    ok: true,
    status: 204,
    latencyMs: 5,
  }),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import { logAuditEvent } from '@/lib/audit/auditLogger';
import * as platformApi from '@/lib/api/platform';
import {
  useSavePlatformSettingsValue,
  useTestPlatformWebhook,
} from '@/hooks/usePlatformSettings/settings-json';

function wrapper() {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

describe('global platform-admin settings hooks', () => {
  beforeEach(() => vi.clearAllMocks());

  it('does not misclassify a canonical null-tenant administrator as unauthenticated', async () => {
    const save = renderHook(() => useSavePlatformSettingsValue(), {
      wrapper: wrapper(),
    });
    const webhook = renderHook(() => useTestPlatformWebhook(), {
      wrapper: wrapper(),
    });

    await act(async () => {
      await save.result.current.mutateAsync({
        key: 'backup_history',
        value: [],
      });
      await webhook.result.current.mutateAsync('webhook-global');
    });

    expect(platformApi.savePlatformSettingsValue).toHaveBeenCalledWith(
      'backup_history',
      [],
    );
    expect(platformApi.testPlatformWebhook).toHaveBeenCalledWith(
      'webhook-global',
    );
    expect(logAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'global-platform-admin',
        tenantId: null,
      }),
    );
  });
});
