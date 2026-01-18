import { useQuery } from "@tanstack/react-query";
import { fetchTableData } from "@/lib/api/system";

export function useDatabaseBrowser(selectedTable: string, page: number, pageSize: number) {
  return useQuery({
    queryKey: ["database-browser", selectedTable, page],
    queryFn: () => fetchTableData(selectedTable, page, pageSize),
  });
}
