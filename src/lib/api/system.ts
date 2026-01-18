/**
 * System API Service
 * 
 * Handles system-level operations like database browsing and network management.
 */

import { supabase } from "@/integrations/supabase/client";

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
  const from = page * pageSize;
  const to = from + pageSize - 1;

  // Dynamic query based on table
  const query = supabase
    .from(table as "tenants") // Casting to "tenants" as a catch-all for table literal type
    .select("*", { count: "exact" })
    .range(from, to)
    .order("created_at", { ascending: false });

  const { data, error, count } = await query;

  if (error) throw error;

  return { rows: (data as Record<string, unknown>[]) || [], total: count || 0 };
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
  console.warn('[DEPRECATED] fetchNetworks: networks table does not exist. Feature not implemented.');
  return [];
}
