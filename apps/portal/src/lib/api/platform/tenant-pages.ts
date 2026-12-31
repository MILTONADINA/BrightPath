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

export type PlatformTenantChoice = { id: string; name: string; domain: string | null };

export type PlatformTenantChoicePage = { items: PlatformTenantChoice[]; next_cursor: string | null };

/** One page of the operator tenant picker read (id, name and domain only). */
export async function fetchPlatformTenantChoices(
  search: string,
  after: string | null
): Promise<PlatformTenantChoicePage> {
  const response = await backendApi.get<PlatformTenantChoicePage>('/platform/tenant-choices', {
    params: {
      limit: PLATFORM_TENANT_PAGE_SIZE,
      ...(search ? { search } : {}),
      ...(after ? { after } : {}),
    },
  });
  return response.data;
}
