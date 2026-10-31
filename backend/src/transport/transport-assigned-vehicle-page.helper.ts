import type { VehicleListFilters } from './vehicle-service-due.helper';

/**
 * A driver's vehicle list is the ordinary list read restricted to the assigned
 * ids, so it has the documented item shape, registration order, filters and
 * paging. The assigned-id scope is authoritative and is exhausted before paging.
 */
export function assignedVehicleFilters(
  vehicleIds: string[],
  filters: VehicleListFilters,
): VehicleListFilters {
  return { ...filters, ids: vehicleIds };
}
