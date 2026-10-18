export const ASSIGNED_VEHICLE_MAX_LIMIT = 100;

/**
 * One page of a driver's assigned vehicles. The assigned-id scope is exhausted
 * first (it is authoritative), then sorted so that page N never repeats page 1,
 * and only the requested slice is loaded.
 */
export async function pageAssignedVehicles<T>(
  vehicleIds: string[],
  query: { page?: number; limit?: number },
  load: (id: string) => Promise<T>,
): Promise<T[]> {
  const limit = Math.min(
    Math.max(query.limit ?? ASSIGNED_VEHICLE_MAX_LIMIT, 1),
    ASSIGNED_VEHICLE_MAX_LIMIT,
  );
  const page = Math.max(query.page ?? 1, 1);
  const ids = [...vehicleIds].sort();
  return Promise.all(ids.slice((page - 1) * limit, page * limit).map(load));
}
