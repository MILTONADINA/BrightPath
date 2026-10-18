import React, { useState } from "react";
import Box from "@mui/material/Box";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import SearchIcon from "@mui/icons-material/Search";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";

interface Column<T> {
  key: keyof T | string;
  header: string;
  render?: (row: T) => React.ReactNode;
}

interface DataTableProps<T> {
  data: T[];
  columns: Column<T>[];
  searchable?: boolean;
  searchFields?: (keyof T)[];
  pageSize?: number;
  onRowClick?: (row: T) => void;
}

function DataTableInner<T extends { id: string }>({
  data,
  columns,
  searchable = false,
  searchFields = [],
  pageSize = 10,
  onRowClick,
}: DataTableProps<T>) {
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const filteredData = searchable
    ? data.filter((row) =>
        searchFields.some((field) => {
          const value = row[field];
          return value && String(value).toLowerCase().includes(searchTerm.toLowerCase());
        })
      )
    : data;

  const totalPages = Math.ceil(filteredData.length / pageSize);
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = startIndex + pageSize;
  const paginatedData = filteredData.slice(startIndex, endIndex);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {searchable && (
        <Box sx={{ position: 'relative' }}>
          <Box component="label" htmlFor="data-table-search" sx={{ position: 'absolute', width: 1, height: 1, p: 0, m: -1, overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap', borderWidth: 0 }}>
            Search table
          </Box>
          <SearchIcon sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', height: 16, width: 16, color: 'text.secondary' }} aria-hidden="true" />
          <Input
            id="data-table-search"
            placeholder="Search..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            sx={{ pl: 5 }}
            aria-label="Search table"
          />
        </Box>
      )}

      <Card>
        <CardContent sx={{ p: 0 }}>
          <Table role="table" aria-label="Data table">
            <TableHeader>
              <TableRow>
                {columns.map((column, ci) => (
                  <TableHead key={String(column.key ?? ci)}>{column.header}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedData.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={columns.length}
                    sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}
                  >
                    No data available
                  </TableCell>
                </TableRow>
              ) : (
                paginatedData.map((row, ri) => (
                  <TableRow
                    key={String(row.id ?? ri)}
                    {...(onRowClick
                      ? {
                          role: "button",
                          tabIndex: 0,
                          onClick: () => onRowClick(row),
                          onKeyDown: (event: React.KeyboardEvent) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              onRowClick(row);
                            }
                          },
                        }
                      : {})}
                    sx={onRowClick ? { transition: 'background-color 150ms', cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } } : undefined}
                  >
                    {columns.map((column, ci) => (
                      <TableCell key={`${String(row.id ?? ri)}-${String(column.key ?? ci)}`}>
                        {column.render
                          ? column.render(row)
                          : String(row[column.key as keyof T] || "-")}
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {totalPages > 1 && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
            Showing {startIndex + 1} to {Math.min(endIndex, filteredData.length)} of{" "}
            {filteredData.length} results
          </Box>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
            >
              <ChevronLeftIcon sx={{ height: 16, width: 16 }} />
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
            >
              Next
              <ChevronRightIcon sx={{ height: 16, width: 16 }} />
            </Button>
          </Box>
        </Box>
      )}
    </Box>
  );
}

export const DataTable = React.memo(DataTableInner) as typeof DataTableInner;
