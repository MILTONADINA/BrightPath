import { backendApi } from '../backend-api-client';
import { fetchAllRows } from '../pagination';

const PLATFORM_TENANT_PAGE_SIZE = 100;

/** Load every page from the canonical platform tenant directory route. */
export function fetchAllPlatformTenantRows<T>(search?: string): Promise<T[]> {
  return fetchAllRows<T>((after) =>
    backendApi.get<T[]>('/platform/tenants', {
      params: {
        limit: PLATFORM_TENANT_PAGE_SIZE,
        ...(after ? { after } : {}),
        ...(search ? { search } : {}),
      },
    })
  );
}
