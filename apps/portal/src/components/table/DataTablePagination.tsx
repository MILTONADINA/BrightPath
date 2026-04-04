import { Button } from "@/components/ui/button";
import { Box } from "@mui/material";
import type { Table as TanstackTable } from "@tanstack/react-table";

interface DataTablePaginationProps<TData> {
  table: TanstackTable<TData>;
}

export function DataTablePagination<TData>({ table }: DataTablePaginationProps<TData>) {
  return (
    <Box sx={{ display: 'flex', flexDirection: { sm: 'row' }, alignItems: 'center', justifyContent: 'space-between', gap: 1.5 }}>
      <Box sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary', order: { xs: 2, sm: 1 } }}>
        {table.getFilteredSelectedRowModel().rows.length} of{" "}
        {table.getFilteredRowModel().rows.length} row(s) selected
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, order: { xs: 1, sm: 2 } }} role="navigation" aria-label="Table pagination">
        <Button
          variant="outline"
          size="sm"
          onClick={() => table.previousPage()}
          disabled={!table.getCanPreviousPage()}
          aria-label="Go to previous page"
        >
          <Box component="span" sx={{ display: { sm: 'inline' } }}>Previous</Box>
          <Box component="span" sx={{ display: { sm: 'none' } }}>Prev</Box>
        </Button>
        <Box sx={{ fontSize: { sm: '0.875rem' }, whiteSpace: 'nowrap' }} aria-live="polite" aria-atomic="true">
          Page {table.getState().pagination.pageIndex + 1} of{" "}
          {table.getPageCount()}
        </Box>
        <Button
          variant="outline"
          size="sm"
          onClick={() => table.nextPage()}
          disabled={!table.getCanNextPage()}
          aria-label="Go to next page"
        >
          Next
        </Button>
      </Box>
    </Box>
  );
}
