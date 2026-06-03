/**
 * System API Service
 *
 * Handles system-level operations like database browsing and network management.
 */

import { backendApi } from "./backendApi";
import { prodConsole } from "@/lib/production-logger";

export interface Network {
  id: string;
  name: string;
  created_at: string;
  network_users: { count: number }[];
}

export interface TableResponse {
  rows: Record<string, unknown>[];
  total: number;
}

/**
 * Fetch generic table data (Admin DB Browser)
 */
export async function fetchTableData(
  table: string,
  page: number,
  pageSize: number
): Promise<TableResponse> {
  const { data } = await backendApi.get<TableResponse>(`/admin/tables/${table}`, {
    params: { page, pageSize, sort: 'created_at:desc' },
  });
  return data || { rows: [], total: 0 };
}

/**
 * Fetch all networks
 * @deprecated The 'networks' table does not exist in the schema.
 * This feature is not implemented. Returns empty array.
 */
export async function fetchNetworks(): Promise<Network[]> {
  // DEPRECATED: The 'networks' table was never created.
  // This function returns an empty array to prevent runtime errors.
  // To implement this feature, add a 'networks' table to the Prisma schema.
  prodConsole.warn('[DEPRECATED] fetchNetworks: networks table does not exist. Feature not implemented.');
  return [];
}
