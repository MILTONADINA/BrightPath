import { useState } from "react";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import SearchIcon from "@mui/icons-material/Search";
import TuneIcon from "@mui/icons-material/Tune";
import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  useReactTable,
  SortingState,
  VisibilityState,
  RowSelectionState,
} from "@tanstack/react-table";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Checkbox } from "@/components/ui/checkbox";
import { Box } from "@mui/material";

interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  searchable?: boolean;
  searchPlaceholder?: string;
  onRowSelectionChange?: (selectedRows: TData[]) => void;
  bulkActions?: React.ReactNode;
  caption?: string;
}

type Density = "compact" | "comfortable";

export function DataTable<TData, TValue>({
  columns,
  data,
  searchable = true,
  searchPlaceholder = "Search...",
  onRowSelectionChange,
  bulkActions,
  caption,
}: DataTableProps<TData, TValue>) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [globalFilter, setGlobalFilter] = useState("");
  const [density, setDensity] = useState<Density>("comfortable");

  // Add selection column if bulk actions are provided
  const enhancedColumns = bulkActions
    ? [
        {
          id: "select",
          header: ({ table }: { table: TanstackTable<TData> }) => (
            <Checkbox
              checked={table.getIsAllPageRowsSelected()}
              onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
              aria-label="Select all"
            />
          ),
          cell: ({ row }: { row: Row<TData> }) => (
            <Checkbox
              checked={row.getIsSelected()}
              onCheckedChange={(value) => row.toggleSelected(!!value)}
              aria-label="Select row"
            />
          ),
          enableSorting: false,
          enableHiding: false,
        },
        ...columns,
      ]
    : columns;

  const table = useReactTable({
    data,
    columns: enhancedColumns as ColumnDef<TData, TValue>[],
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: (updater) => {
      setRowSelection(updater);
      const newSelection = typeof updater === "function" ? updater(rowSelection) : updater;
      const selectedRows = Object.keys(newSelection)
        .filter((key) => newSelection[key])
        .map((key) => data[parseInt(key)]);
      onRowSelectionChange?.(selectedRows);
    },
    onGlobalFilterChange: setGlobalFilter,
    globalFilterFn: "includesString",
    state: {
      sorting,
      columnVisibility,
      rowSelection,
      globalFilter,
    },
  });

  const selectedCount = table.getFilteredSelectedRowModel().rows.length;

  return (
    <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 } }}>
      {/* Toolbar */}
      <Box sx={{ display: 'flex', flexDirection: { sm: 'row' }, alignItems: { sm: 'center' }, gap: { sm: 2 } }}>
        <Box sx={{ display: 'flex', flexDirection: { sm: 'row' }, alignItems: { sm: 'center' }, gap: 1, flex: 1, minWidth: 0 }}>
          {searchable && (
            <Box sx={{ position: 'relative', width: '100%', flex: { sm: 1 }, maxWidth: { sm: '24rem' } }}>
              <SearchIcon sx={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', height: 16, width: 16, color: 'text.secondary', pointerEvents: 'none' }} aria-hidden="true" />
              <Input
                placeholder={searchPlaceholder}
                value={globalFilter}
                onChange={(e) => setGlobalFilter(e.target.value)}
                sx={{ pl: 4, width: '100%' }}
                aria-label="Search table"
                role="searchbox"
              />
            </Box>
          )}
          {selectedCount > 0 && bulkActions && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
              <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary', whiteSpace: 'nowrap' }}>
                {selectedCount} selected
              </Box>
              {bulkActions}
            </Box>
          )}
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {/* Density toggle */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" sx={{ flex: { sm: 'none' } }} aria-label="Change table density">
                <TuneIcon sx={{ height: 16, width: 16, mr: { sm: 1 } }} aria-hidden="true" />
                <Box component="span" sx={{ display: { sm: 'inline' } }}>Density</Box>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" sx={{ zIndex: 50 }}>
              <DropdownMenuLabel>Display density</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuCheckboxItem
                checked={density === "compact"}
                onCheckedChange={() => setDensity("compact")}
              >
                Compact
              </DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem
                checked={density === "comfortable"}
                onCheckedChange={() => setDensity("comfortable")}
              >
                Comfortable
              </DropdownMenuCheckboxItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Column visibility */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" sx={{ flex: { sm: 'none' } }}>
                <Box component="span" sx={{ display: { sm: 'inline' } }}>Columns</Box>
                <Box component="span" sx={{ display: { sm: 'none' } }}>Cols</Box>
                <KeyboardArrowDownIcon sx={{ ml: 1, height: 16, width: 16 }} />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" sx={{ width: '180px', zIndex: 50 }}>
              <DropdownMenuLabel>Toggle columns</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {table
                .getAllColumns()
                .filter((column) => column.getCanHide())
                .map((column) => {
                  return (
                    <DropdownMenuCheckboxItem
                      key={column.id}
                      checked={column.getIsVisible()}
                      onCheckedChange={(value) => column.toggleVisibility(!!value)}
                    >
                      {column.id}
                    </DropdownMenuCheckboxItem>
                  );
                })}
            </DropdownMenuContent>
          </DropdownMenu>
        </Box>
      </Box>

      {/* Table */}
      <Box sx={{ borderRadius: 2, border: 1, borderColor: 'divider', overflow: 'hidden' }}>
        <Box sx={{ overflowX: 'auto', px: { sm: 0 }, mx: { sm: 0 } }}>
          <Table role="table" aria-label={caption || "Data table"} sx={{ minWidth: '100%' }}>
            {caption && (
              <Box component="caption" sx={{ position: 'absolute', width: 1, height: 1, p: 0, m: -1, overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap', border: 0 }}>{caption}</Box>
            )}
            {!caption && (
              <Box component="caption" sx={{ position: 'absolute', width: 1, height: 1, p: 0, m: -1, overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap', border: 0 }}>Data table with {table.getRowModel().rows.length} rows</Box>
            )}
          <TableHeader sx={{ position: 'sticky', top: 0, bgcolor: 'background.default', zIndex: 10 }}>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  const isSortable = header.column.getCanSort();
                  const sortDirection = header.column.getIsSorted();
                  const ariaSort = sortDirection === 'asc' ? 'ascending' : sortDirection === 'desc' ? 'descending' : 'none';

                  return (
                    <TableHead
                      key={header.id}
                      scope="col"
                      sx={{
                        py: density === "compact" ? 1 : { xs: 1, sm: 1.5 },
                        ...(isSortable && { cursor: 'pointer', userSelect: 'none', '&:focus': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: '2px' } }),
                      }}
                      aria-sort={isSortable ? ariaSort : undefined}
                      onClick={header.column.getToggleSortingHandler()}
                      onKeyDown={(e) => {
                        if (isSortable && (e.key === 'Enter' || e.key === ' ')) {
                          e.preventDefault();
                          header.column.toggleSorting();
                        }
                      }}
                      tabIndex={isSortable ? 0 : undefined}
                      role={isSortable ? "columnheader button" : "columnheader"}
                      aria-label={isSortable ? `Sort by ${header.column.id}${sortDirection ? ` (currently ${sortDirection === 'asc' ? 'ascending' : 'descending'})` : ''}` : undefined}
                    >
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() && "selected"}
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      row.toggleSelected();
                    }
                    // Arrow key navigation
                    if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      const nextRow = table.getRowModel().rows[row.index + 1];
                      if (nextRow) {
                        const nextElement = document.querySelector(`[data-row-id="${nextRow.id}"]`) as HTMLElement;
                        nextElement?.focus();
                      }
                    }
                    if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      const prevRow = table.getRowModel().rows[row.index - 1];
                      if (prevRow) {
                        const prevElement = document.querySelector(`[data-row-id="${prevRow.id}"]`) as HTMLElement;
                        prevElement?.focus();
                      }
                    }
                  }}
                  data-row-id={row.id}
                  sx={{ '&:focus': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: '2px' } }}
                  role="row"
                  aria-selected={row.getIsSelected()}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      sx={{ py: density === "compact" ? 1 : { xs: 1, sm: 1.5 } }}
                      role="gridcell"
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={enhancedColumns.length} sx={{ height: 96, textAlign: 'center' }}>
                  No results.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        </Box>
      </Box>

      {/* Pagination */}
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
    </Box>
  );
}
