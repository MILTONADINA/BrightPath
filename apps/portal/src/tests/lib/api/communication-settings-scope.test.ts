/**
 * BUG-06: GET /communication/settings is tenant-wide (ADR-006,
 * assertTenantWideOrganizationScope). The backend refuses a school-scoped admin
 * with a 403 whose message says tenant-wide authority is required. Only that
 * refusal may degrade to defaults; every other failure (including any other
 * 403, e.g. for a tenant-wide admin) must surface as an error.
 *
 * The portal session exposes no grant-scope signal (AuthContext only carries the
 * profile's home school), so the query cannot be disabled for school-scoped
 * admins; the response discriminates instead.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AxiosError, AxiosHeaders } from 'axios';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get } }));

import { fetchCommunicationSettings } from '@/lib/api/admin/school-settings';
import {
  fetchCommunicationSettings as fetchPermissionsSettings,
  fetchCommunicationPermissions,
} from '@/lib/api/communication/settings-and-permissions';

const SCHOOL_SCOPED_MESSAGE = 'Tenant-wide authority is required to administer communication settings';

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

const fetchers = [
  ['admin school-settings fetcher', fetchCommunicationSettings],
  ['communication permissions fetcher', fetchPermissionsSettings],
] as const;

describe.each(fetchers)('%s scope handling (BUG-06)', (_name, fetchSettings) => {
  beforeEach(() => {
    get.mockReset();
  });

  it('returns null for the deliberate school-scoped refusal', async () => {
    get.mockRejectedValue(httpError(403, SCHOOL_SCOPED_MESSAGE));
    await expect(fetchSettings('t1')).resolves.toBeNull();
  });

  it('rethrows a 403 that is not the tenant-wide refusal (role denial)', async () => {
    get.mockRejectedValue(httpError(403, 'Insufficient role'));
    await expect(fetchSettings('t1')).rejects.toBeInstanceOf(AxiosError);
  });

  it('rethrows a 403 with no readable envelope (cannot be told apart)', async () => {
    get.mockRejectedValue(httpError(403));
    await expect(fetchSettings('t1')).rejects.toBeInstanceOf(AxiosError);
  });

  it('still rethrows a real server fault', async () => {
    get.mockRejectedValue(httpError(500));
    await expect(fetchSettings('t1')).rejects.toBeInstanceOf(AxiosError);
  });

  it('sends no tenantId param: the tenant comes from the JWT', async () => {
    get.mockResolvedValue({ data: { sms_enabled: true } });
    await fetchSettings('t1');
    expect(get).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledWith('/communication/settings');
  });
});

describe('admin school-settings fetcher 402/404 degradation', () => {
  beforeEach(() => {
    get.mockReset();
  });

  it.each([402, 404])('returns null for %i', async (status) => {
    get.mockRejectedValue(httpError(status));
    await expect(fetchCommunicationSettings('t1')).resolves.toBeNull();
  });

  it('returns null for an empty body', async () => {
    get.mockResolvedValue({ data: null });
    await expect(fetchCommunicationSettings('t1')).resolves.toBeNull();
  });
});

describe('communication permissions fetcher scope handling (GET /communication/permissions is tenant-wide too)', () => {
  beforeEach(() => {
    get.mockReset();
  });

  it('returns [] for the deliberate school-scoped refusal', async () => {
    get.mockRejectedValue(httpError(403, SCHOOL_SCOPED_MESSAGE));
    await expect(fetchCommunicationPermissions('t1')).resolves.toEqual([]);
    expect(get).toHaveBeenCalledWith('/communication/permissions');
  });

  it('rethrows a 403 that is not the tenant-wide refusal', async () => {
    get.mockRejectedValue(httpError(403, 'Insufficient role'));
    await expect(fetchCommunicationPermissions('t1')).rejects.toBeInstanceOf(AxiosError);
  });

  it('rethrows a real server fault', async () => {
    get.mockRejectedValue(httpError(500));
    await expect(fetchCommunicationPermissions('t1')).rejects.toBeInstanceOf(AxiosError);
  });
});

describe('communication permissions fetcher settings read: 402/404 are not degraded', () => {
  beforeEach(() => {
    get.mockReset();
  });

  // Unlike the admin school-settings tab (which shows defaults when the add-on
  // is absent), this reader only degrades the deliberate school-scoped refusal.
  it.each([402, 404])('rethrows %i instead of returning silent defaults', async (status) => {
    get.mockRejectedValue(httpError(status));
    await expect(fetchPermissionsSettings('t1')).rejects.toBeInstanceOf(AxiosError);
  });
});
