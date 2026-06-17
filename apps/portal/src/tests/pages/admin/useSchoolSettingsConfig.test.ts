/**
 * Tests for useSchoolSettingsConfig — asserts the save handlers call the
 * underlying mutations with the EXACT param key/shape the mutationFns
 * destructure. R75 regression guard:
 *   - handleSaveCommunication must pass `settings:` (not `data:`) — useAdmin.ts
 *     useUpdateCommunicationSettings destructures `{ tenantId, settings }`.
 *   - handleUpdatePrivacy must pass `config:` (not `data:`) — useAdmin.ts
 *     useUpdateTenantConfig destructures `{ tenantId, config }`.
 * A wrong key silently saves `{}` (the mutationFn receives `undefined`).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

const updateCommSettings = vi.fn().mockResolvedValue(undefined);
const updateTenantConfig = vi.fn().mockResolvedValue(undefined);

vi.mock('@/hooks/useAdmin', () => ({
  useCommunicationSettings: () => ({ data: undefined }),
  useUpdateCommunicationSettings: () => ({ mutateAsync: updateCommSettings }),
  useTenantConfig: () => ({ data: undefined }),
  useUpdateTenantConfig: () => ({ mutateAsync: updateTenantConfig }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 'ten1' } }),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { patch: vi.fn().mockResolvedValue({ data: {} }) },
}));

import { useSchoolSettingsConfig } from '@/pages/admin/hooks/useSchoolSettingsConfig';

describe('useSchoolSettingsConfig', () => {
  beforeEach(() => {
    updateCommSettings.mockClear();
    updateTenantConfig.mockClear();
  });

  it('handleSaveCommunication calls updateCommSettings with a `settings` key (not `data`)', async () => {
    const { result } = renderHook(() => useSchoolSettingsConfig());
    await act(async () => {
      await result.current.handleSaveCommunication();
    });

    expect(updateCommSettings).toHaveBeenCalledTimes(1);
    const arg = updateCommSettings.mock.calls[0][0];
    expect(arg).toHaveProperty('tenantId', 'ten1');
    // The bug used `data:` — assert the correct destructured key is present
    // and carries the real channel flags, not undefined.
    expect(arg).toHaveProperty('settings');
    expect(arg).not.toHaveProperty('data');
    expect(arg.settings).toEqual({
      sms_enabled: false,
      whatsapp_enabled: false,
      email_enabled: true,
    });
  });

  it('handleUpdatePrivacy calls updateTenantConfig with a `config` key (not `data`)', async () => {
    const { result } = renderHook(() => useSchoolSettingsConfig());
    await act(async () => {
      await result.current.handleUpdatePrivacy();
    });

    expect(updateTenantConfig).toHaveBeenCalledTimes(1);
    const arg = updateTenantConfig.mock.calls[0][0];
    expect(arg).toHaveProperty('tenantId', 'ten1');
    expect(arg).toHaveProperty('config');
    expect(arg).not.toHaveProperty('data');
    // Shape: { config: { settings: {...} } } with the real privacy flags.
    expect(arg.config.settings).toMatchObject({
      require_consent: true,
      allow_data_export: true,
      audit_logging: true,
    });
  });
});
