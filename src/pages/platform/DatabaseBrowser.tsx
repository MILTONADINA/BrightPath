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
import { IconButton, Tooltip } from "@mui/material";
import { useDatabaseBrowser } from "@/hooks/useDatabaseBrowser";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

import { DashboardLayout } from "@/components/DashboardLayout";
import { useToast } from "@/hooks/useToast";
import { useTranslation } from "react-i18next";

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
  { name: "feature_flags", description: "Feature toggles" },
  { name: "announcements", description: "System announcements" },
] as const;

type TableName = typeof BROWSABLE_TABLES[number]["name"];

export default function DatabaseBrowser() {
  const { t } = useTranslation('pages');
  const { toast } = useToast();
  const [selectedTable, setSelectedTable] = useState<TableName>("tenants");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(0);
  const pageSize = 25;

  // Fetch table data
  const { data: tableData, isLoading, refetch } = useDatabaseBrowser(selectedTable, page, pageSize);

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
    if (!tableData?.rows || tableData.rows.length === 0) {
      toast({ title: "No data to export", variant: "destructive" });
      return;
    }

    const headers = columns.join(",");
    const csvRows = tableData.rows.map((row) =>
      columns.map((col) => {
        const val = (row as Record<string, unknown>)[col];
        // Escape quotes and wrap in quotes
        const escaped = String(val ?? "").replace(/"/g, '""');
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
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Database Browser</h1>
            <p className="text-muted-foreground">
              View database tables (read-only)
            </p>
          </div>
          <Badge variant="outline" className="text-amber-600">
            Read-Only Access
          </Badge>
        </div>

        {/* Table Selection */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <StorageIcon className="h-5 w-5" />
              Select Table
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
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
                  className="gap-2"
                >
                  <TableChartIcon className="h-4 w-4" />
                  {table.name}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Data Browser */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>{selectedTable}</CardTitle>
                <CardDescription>
                  {BROWSABLE_TABLES.find((t) => t.name === selectedTable)?.description}
                  {" • "}
                  {tableData?.total || 0} total records
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <SearchIcon className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-8 w-64"
                  />
                </div>
                <Tooltip title="Refresh Data">
                  <IconButton onClick={() => refetch()}>
                    <RefreshIcon />
                  </IconButton>
                </Tooltip>
                <Button variant="outline" onClick={handleExportCsv}>
                  <DownloadIcon className="h-4 w-4 mr-2" />
                  Export CSV
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <CircularProgress className="h-8 w-8 animate-spin" />
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        {columns.slice(0, 8).map((col) => (
                          <TableHead key={col} className="whitespace-nowrap">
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
                              className="max-w-[200px] truncate text-sm"
                            >
                              {formatCellValue((row as Record<string, unknown>)[col])}
                            </TableCell>
                          ))}
                          {columns.length > 8 && (
                            <TableCell className="text-muted-foreground text-xs">
                              ...
                            </TableCell>
                          )}
                        </TableRow>
                      ))}
                      {(!filteredRows || filteredRows.length === 0) && (
                        <TableRow>
                          <TableCell colSpan={columns.length} className="text-center py-8 text-muted-foreground">
                            No records found
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>

                {/* Pagination */}
                <div className="flex items-center justify-between mt-4">
                  <p className="text-sm text-muted-foreground">
                    Showing {page * pageSize + 1} - {Math.min((page + 1) * pageSize, tableData?.total || 0)} of {tableData?.total || 0}
                  </p>
                  <div className="flex gap-2">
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
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Info */}
        <Card>
          <CardHeader>
            <CardTitle>About Database Browser</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground space-y-2">
            <p>This is a <strong>read-only</strong> view of the database for quick lookups and audits.</p>
            <p>For data modifications, use the appropriate admin pages or Supabase dashboard.</p>
            <p className="text-amber-600">⚠️ Sensitive fields (passwords, tokens) are not displayed.</p>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
