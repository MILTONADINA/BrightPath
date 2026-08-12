import { backendApi } from '../backend-api-client';
import { fetchAllRows } from '../pagination';

const PLATFORM_TENANT_PAGE_SIZE = 100;

/** Load every page from the canonical platform tenant directory route. */
export function fetchAllPlatformTenantRows<T>(search?: string): Promise<T[]> {
  return fetchAllRows<T>((page) =>
    backendApi.get<T[]>('/platform/tenants', {
      params: {
        page,
        limit: PLATFORM_TENANT_PAGE_SIZE,
        ...(search ? { search } : {}),
      },
    })
  );
}
