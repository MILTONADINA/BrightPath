import { CLIENT_ROW_EXPORT_ADMITTED } from "@/lib/release/clientRowExport";
/**
 * Database Browser
 * Platform Admin - View database tables and records (read-only)
 */

import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import StorageIcon from "@mui/icons-material/Storage";
import SearchIcon from "@mui/icons-material/Search";
import DownloadIcon from "@mui/icons-material/Download";
import RefreshIcon from "@mui/icons-material/Refresh";
import TableChartIcon from "@mui/icons-material/TableChart";
import { Box, IconButton, Tooltip } from "@mui/material";
import { useDatabaseBrowser } from "@/hooks/useDatabaseBrowser";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

import { DashboardLayout } from "@/components/DashboardLayout";
import { useToast } from "@/hooks/useToast";
import { neutralizeSpreadsheetValue } from "@/lib/spreadsheet-safe";

// Key tables that are safe to browse
const BROWSABLE_TABLES = [
  { name: "tenants", description: "All institutions" },
  { name: "profiles", description: "User profiles" },
  { name: "students", description: "Student records" },
  { name: "staff", description: "Staff records" },
  { name: "classes", description: "Class definitions" },
  { name: "subscription_invoices", description: "Billing invoices" },
  { name: "plan_instances", description: "Active subscriptions" },
  { name: "audit_logs", description: "Activity logs" },
  { name: "announcements", description: "System announcements" },
] as const;

type TableName = typeof BROWSABLE_TABLES[number]["name"];

export default function DatabaseBrowser() {
  const { toast } = useToast();
  const [selectedTable, setSelectedTable] = useState<TableName>("tenants");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(0);
  const pageSize = 25;

  // Fetch table data
  const { data: tableData, isLoading, isError, refetch } = useDatabaseBrowser(selectedTable, page, pageSize);

  // Get column names from first row
  const columns = tableData?.rows[0] ? Object.keys(tableData.rows[0]) : [];

  // Filter rows by search (simple client-side filter)
  const filteredRows = tableData?.rows.filter((row) => {
    if (!searchQuery) return true;
    const searchLower = searchQuery.toLowerCase();
    return Object.values(row).some((val) =>
      String(val).toLowerCase().includes(searchLower)
    );
  });

  const handleExportCsv = () => {
    if (!CLIENT_ROW_EXPORT_ADMITTED) return;
    if (!tableData?.rows || tableData.rows.length === 0) {
      toast({ title: "No data to export", variant: "destructive" });
      return;
    }

    const headers = columns.join(",");
    const csvRows = tableData.rows.map((row) =>
      columns.map((col) => {
        const val = (row as Record<string, unknown>)[col];
        // Neutralize formula-injection FIRST, then escape quotes and wrap.
        const escaped = String(neutralizeSpreadsheetValue(val ?? "")).replace(/"/g, '""');
        return `"${escaped}"`;
      }).join(",")
    );

    const csv = [headers, ...csvRows].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${selectedTable}_export.csv`;
    a.click();
    URL.revokeObjectURL(url);

    toast({ title: "Exported to CSV", description: `${tableData.rows.length} rows` });
  };

  const formatCellValue = (value: unknown): string => {
    if (value === null || value === undefined) return "—";
    if (typeof value === "object") return JSON.stringify(value).slice(0, 50) + "...";
    if (typeof value === "boolean") return value ? "✓" : "✗";
    const str = String(value);
    if (str.length > 50) return str.slice(0, 50) + "...";
    return str;
  };

  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Database Browser</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              View database tables (read-only)
            </Box>
          </div>
          <Badge variant="outline" sx={{ color: 'warning.dark' }}>
            Read-Only Access
          </Badge>
        </Box>

        {/* Table Selection */}
        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <StorageIcon sx={{ height: 20, width: 20 }} />
              Select Table
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              {BROWSABLE_TABLES.map((table) => (
                <Button
                  key={table.name}
                  variant={selectedTable === table.name ? "default" : "outline"}
                  size="sm"
                  onClick={() => {
                    setSelectedTable(table.name);
                    setPage(0);
                    setSearchQuery("");
                  }}
                  sx={{ gap: 1 }}
                >
                  <TableChartIcon sx={{ height: 16, width: 16 }} />
                  {table.name}
                </Button>
              ))}
            </Box>
          </CardContent>
        </Card>

        {/* Data Browser */}
        <Card>
          <CardHeader>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <CardTitle>{selectedTable}</CardTitle>
                <CardDescription>
                  {BROWSABLE_TABLES.find((t) => t.name === selectedTable)?.description}
                  {" • "}
                  {tableData?.total || 0} total records
                </CardDescription>
              </div>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Box sx={{ position: 'relative' }}>
                  <SearchIcon sx={{ position: 'absolute', left: 8, top: 10, height: 16, width: 16, color: 'text.secondary' }} />
                  <Input
                    placeholder="Search..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    sx={{ pl: 4, width: 256 }}
                  />
                </Box>
                <Tooltip title="Refresh Data">
                  <IconButton aria-label="Refresh" onClick={() => { void refetch(); /* TanStack refetch/invalidate resolves instead of rejecting by default */ }}>
                    <RefreshIcon />
                  </IconButton>
                </Tooltip>
                {CLIENT_ROW_EXPORT_ADMITTED && (
                <Button variant="outline" onClick={handleExportCsv}>
                  <DownloadIcon sx={{ height: 16, width: 16, mr: 1 }} />
                  Export CSV
                </Button>
                )}
              </Box>
            </Box>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4 }}>
                <CircularProgress size={32} />
              </Box>
            ) : (
              <>
                <Box sx={{ overflowX: 'auto' }}>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        {columns.slice(0, 8).map((col) => (
                          <TableHead key={col} sx={{ whiteSpace: 'nowrap' }}>
                            {col}
                          </TableHead>
                        ))}
                        {columns.length > 8 && (
                          <TableHead>+{columns.length - 8} more</TableHead>
                        )}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredRows?.map((row, idx) => (
                        <TableRow key={String((row as Record<string, unknown>).id || idx)}>
                          {columns.slice(0, 8).map((col) => (
                            <TableCell
                              key={col}
                              sx={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: '0.875rem' }}
                            >
                              {formatCellValue((row as Record<string, unknown>)[col])}
                            </TableCell>
                          ))}
                          {columns.length > 8 && (
                            <TableCell sx={{ color: 'text.secondary', fontSize: '0.75rem' }}>
                              ...
                            </TableCell>
                          )}
                        </TableRow>
                      ))}
                      {isError && (!filteredRows || filteredRows.length === 0) && (
                        <TableRow>
                          <TableCell colSpan={columns.length || 1} sx={{ textAlign: 'center', py: 4, color: 'error.main' }}>
                            Failed to load this table. It may not be available for browsing.
                          </TableCell>
                        </TableRow>
                      )}
                      {!isError && (!filteredRows || filteredRows.length === 0) && (
                        <TableRow>
                          <TableCell colSpan={columns.length || 1} sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                            No records found
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </Box>

                {/* Pagination */}
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mt: 2 }}>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    Showing {page * pageSize + 1} - {Math.min((page + 1) * pageSize, tableData?.total || 0)} of {tableData?.total || 0}
                  </Box>
                  <Box sx={{ display: 'flex', gap: 1 }}>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPage(Math.max(0, page - 1))}
                      disabled={page === 0}
                    >
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPage(page + 1)}
                      disabled={(page + 1) * pageSize >= (tableData?.total || 0)}
                    >
                      Next
                    </Button>
                  </Box>
                </Box>
              </>
            )}
          </CardContent>
        </Card>

        {/* Info */}
        <Card>
          <CardHeader>
            <CardTitle>About Database Browser</CardTitle>
          </CardHeader>
          <CardContent sx={{ fontSize: '0.875rem', color: 'text.secondary', display: 'flex', flexDirection: 'column', gap: 1 }}>
            <p>This is a <strong>read-only</strong> view of the database for quick lookups and audits.</p>
            <p>For data modifications, use the appropriate admin pages or Supabase dashboard.</p>
            <Box component="p" sx={{ color: 'warning.dark' }}>⚠️ Sensitive fields (passwords, tokens) are not displayed.</Box>
          </CardContent>
        </Card>
      </Box>
    </DashboardLayout>
  );
}
