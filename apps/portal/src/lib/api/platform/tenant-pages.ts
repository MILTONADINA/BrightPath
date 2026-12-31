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

/** Every page of the operator tenant picker read (id, name and domain only). */
export async function fetchPlatformTenantChoices(): Promise<PlatformTenantChoice[]> {
  const rows: PlatformTenantChoice[] = [];
  let after: string | null = null;
  do {
    const response: { data: { items: PlatformTenantChoice[]; next_cursor: string | null } } =
      await backendApi.get('/platform/tenant-choices', {
        params: { limit: PLATFORM_TENANT_PAGE_SIZE, ...(after ? { after } : {}) },
      });
    rows.push(...response.data.items);
    after = response.data.next_cursor;
  } while (after);
  return rows;
}
