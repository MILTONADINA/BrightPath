import axios from 'axios';
import { backendApi } from '../backendApi';

/**
 * GET /communication/settings is tenant-wide (ADR-006,
 * assertTenantWideOrganizationScope). The backend refuses a school-scoped
 * admin with a 403 whose error envelope carries this message prefix. The portal
 * session exposes no grant-scope signal (AuthContext only has the profile's
 * home school), so the response is the only way to tell that refusal apart
 * from other 403s (role denial, missing tenant context), which must surface.
 */
const TENANT_WIDE_REQUIRED_PREFIX = 'Tenant-wide authority is required';

export function isSchoolScopedRefusal(error: unknown): boolean {
  if (!axios.isAxiosError(error) || error.response?.status !== 403) return false;
  const body: unknown = error.response.data;
  if (typeof body !== 'object' || body === null) return false;
  const envelope = (body as { error?: unknown }).error;
  if (typeof envelope !== 'object' || envelope === null) return false;
  const message = (envelope as { message?: unknown }).message;
  return typeof message === 'string' && message.startsWith(TENANT_WIDE_REQUIRED_PREFIX);
}

/**
 * The single reader of GET /communication/settings. Both portal callers (the
 * admin school-settings tab and the communication permissions hook) go through
 * it so the tenant-wide refusal handling cannot drift. `degradeStatuses` is the
 * only per-caller policy: HTTP statuses that mean "no settings" (null) rather
 * than a fault. A school-scoped refusal always degrades; everything else throws.
 */
export async function readCommunicationSettings<T>(
  degradeStatuses: readonly number[] = []
): Promise<T | null> {
  try {
    const { data } = await backendApi.get<T | null>('/communication/settings');
    return data ?? null;
  } catch (error) {
    const status = axios.isAxiosError(error) ? error.response?.status : undefined;
    if (
      (status !== undefined && degradeStatuses.includes(status)) ||
      isSchoolScopedRefusal(error)
    ) {
      return null;
    }
    throw error;
  }
}
