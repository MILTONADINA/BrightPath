import { backendApi } from './backendApi';

const VEHICLE_PAGE_SIZE = 100;
const VEHICLE_MAX_PAGES = 1000;

/** Reads every page of GET /transport/vehicles (the backend pages at <=100) so a fleet over 100 is never silently truncated. */
export async function fetchAllTransportVehicleRows<T>(
  filters: Record<string, string> = {},
): Promise<T[]> {
  const all: T[] = [];
  for (let page = 1; page <= VEHICLE_MAX_PAGES; page += 1) {
    const { data } = await backendApi.get<T[]>('/transport/vehicles', {
      params: { ...filters, page: String(page), limit: String(VEHICLE_PAGE_SIZE) },
    });
    all.push(...data);
    if (data.length < VEHICLE_PAGE_SIZE) return all;
  }
  throw new Error('Vehicles exceeded the page bound');
}
