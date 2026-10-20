/**
 * BUG-06: GET /communication/settings is tenant-global and requires a
 * tenant-wide grant (assertTenantWideOrganizationScope). A school-scoped admin
 * gets a deliberate 403; the portal must treat it as "not available at this
 * scope" (null), not as a fault that react-query retries.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AxiosError } from 'axios';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get } }));

import { fetchCommunicationSettings } from '@/lib/api/admin/school-settings';

const httpError = (status: number) =>
  new AxiosError('refused', String(status), undefined, undefined, {
    status,
    data: {},
    statusText: '',
    headers: {},
    config: {} as never,
  });

describe('fetchCommunicationSettings scope handling (BUG-06)', () => {
  beforeEach(() => {
    get.mockReset();
  });

  it('returns null for a 403 from a school-scoped admin', async () => {
    get.mockRejectedValue(httpError(403));
    const result = await fetchCommunicationSettings('t1');
    expect(result).toBeNull();
  });

  it('still rethrows a real server fault', async () => {
    get.mockRejectedValue(httpError(500));
    await expect(fetchCommunicationSettings('t1')).rejects.toBeInstanceOf(AxiosError);
  });
});
