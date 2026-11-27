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
const tenantConfigData: { current: unknown } = { current: undefined };
const communicationData: { current: unknown } = { current: undefined };

vi.mock('@/hooks/useAdmin', () => ({
  useCommunicationSettings: () => ({ data: communicationData.current }),
  useUpdateCommunicationSettings: () => ({ mutateAsync: updateCommSettings }),
  useTenantConfig: () => ({ data: tenantConfigData.current }),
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
    tenantConfigData.current = undefined;
    communicationData.current = undefined;
  });

  it('hydrates privacy and localization from the canonical config envelope', async () => {
    tenantConfigData.current = {
      config: {
        currency: 'NGN',
        timezone: 'Africa/Lagos',
        settings: {
          require_consent: false,
          allow_data_export: false,
          audit_logging: false,
          language: 'fr',
          date_format: 'YYYY-MM-DD',
        },
      },
    };

    const { result } = renderHook(() => useSchoolSettingsConfig());

    expect(result.current.privacySettings).toEqual({
      requireConsentForCommunications: false,
      allowDataExport: false,
      auditLogging: false,
    });
    expect(result.current.localizationSettings).toEqual({
      language: 'fr',
      currency: 'NGN',
      timezone: 'Africa/Lagos',
      dateFormat: 'YYYY-MM-DD',
    });
  });

  it('handleSaveCommunication calls updateCommSettings with a `settings` key (not `data`)', async () => {
    // The backend aggregate (communication-settings.service.ts) answers the
    // `enable_*` vocabulary the school-settings page reads and writes.
    communicationData.current = {
      enable_sms: false,
      enable_whatsapp: false,
      enable_email: true,
    };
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
      enable_sms: false,
      enable_whatsapp: false,
      enable_email: true,
    });
  });

  it('does not manufacture communication settings when their read never completed', async () => {
    const { result } = renderHook(() => useSchoolSettingsConfig());
    await act(async () => {
      await result.current.handleSaveCommunication();
    });

    expect(updateCommSettings).not.toHaveBeenCalled();
    expect(result.current.communicationSettingsLoaded).toBe(false);
  });

  it('handleUpdatePrivacy calls updateTenantConfig with a `config` key (not `data`)', async () => {
    // The config envelope must be READ before this save is allowed at all
    // (INV-TRUTH-005): saving from an unloaded config would both invent three
    // privacy flags and spread an empty envelope over the stored settings.
    // The param-key regression this test guards is asserted on the loaded path.
    tenantConfigData.current = {
      config: {
        currency: 'KES',
        timezone: 'Africa/Nairobi',
        settings: { require_consent: true, allow_data_export: true, audit_logging: true },
      },
    };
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
