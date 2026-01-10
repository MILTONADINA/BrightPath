import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function useDatabaseBrowser(selectedTable: string, page: number, pageSize: number) {
  return useQuery({
    queryKey: ["database-browser", selectedTable, page],
    queryFn: async () => {
      const from = page * pageSize;
      const to = from + pageSize - 1;

      // Dynamic query based on table
      const query = supabase
        .from(selectedTable as "tenants")
        .select("*", { count: "exact" })
        .range(from, to)
        .order("created_at", { ascending: false });

      const { data, error, count } = await query;

      if (error) throw error;

      return { rows: (data as Record<string, unknown>[]) || [], total: count || 0 };
    },
  });
}
