import axios from 'axios';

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
