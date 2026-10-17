import { backendApi } from './backendApi';
import { fetchAllRows, type PageResponse, unwrapPage } from './pagination';

type RouteFilters = {
  organizationId?: string;
  vehicleRegistration?: string;
  active?: boolean;
};

/** Exhaust the canonical cursor-paginated route catalogue without truncation. */
export function fetchAllTransportRouteRows<T>(
  filters: RouteFilters = {},
): Promise<T[]> {
  return fetchAllRows<T>(
    async (after) => {
      const response = await backendApi.get<unknown>('/transport/routes', {
        params: {
          ...(filters.organizationId ? { organizationId: filters.organizationId } : {}),
          ...(filters.vehicleRegistration
            ? { vehicleRegistration: filters.vehicleRegistration }
            : {}),
          ...(filters.active === undefined ? {} : { active: filters.active }),
          limit: 100,
          ...(after ? { after } : {}),
        },
      });
      const page = unwrapPage(response as PageResponse<T[]>);
      if (!page.meta || typeof page.meta.hasMore !== 'boolean') {
        throw new Error(
          'Transport route catalogue pagination omitted authoritative metadata',
        );
      }
      return { data: { data: page.data, meta: page.meta } };
    },
    { resource: 'Transport route catalogue' },
  );
}
