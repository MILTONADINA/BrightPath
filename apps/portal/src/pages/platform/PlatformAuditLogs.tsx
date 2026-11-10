import { CLIENT_ROW_EXPORT_ADMITTED } from "@/lib/release/clientRowExport";
/**
 * Platform Admin Audit Log Viewer
 * Comprehensive audit log viewer with filtering, search, and export
 */

import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import CloseIcon from "@mui/icons-material/Close";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import FilterListIcon from "@mui/icons-material/FilterList";
import SearchIcon from "@mui/icons-material/Search";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { usePlatformAuditLogs } from "@/hooks/usePlatformAuditLogs";
import { ErrorState } from "@/components/shared/ErrorState";
import { AuditLogDetailDialog } from "./AuditLogDetailDialog";

export default function PlatformAuditLogs() {
  const {
    filters,
    setFilters,
    selectedLog,
    setSelectedLog,
    showFilters,
    toggleFilters,
    logs,
    isLoading,
    isLogsError,
    logsError,
    refetchLogs,
    uniqueActions,
    uniqueEntityTypes,
    handleExport,
    clearFilters,
    hasActiveFilters,
  } = usePlatformAuditLogs();

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Box>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Audit Logs</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Platform actions, impersonation trails, and system changes
          </Box>
        </Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outline" onClick={toggleFilters}>
            <FilterListIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Filters
            {hasActiveFilters && (
              <Badge variant="destructive" sx={{ ml: 1 }}>
                {Object.values(filters).filter((v) => v !== "").length}
              </Badge>
            )}
          </Button>
          {CLIENT_ROW_EXPORT_ADMITTED && (
          <Button onClick={() => { void handleExport(); /* handleExport catches its own errors */ }} disabled={!logs || logs.length === 0}>
            <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Export
          </Button>
          )}
        </Box>
      </Box>

      {/* Filters */}
      {showFilters && (
        <Card>
          <CardHeader>
            <CardTitle>Filter Logs</CardTitle>
            <CardDescription>Narrow down audit logs by various criteria</CardDescription>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)', lg: 'repeat(3, 1fr)' }, gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Search</Label>
                <Box sx={{ position: 'relative' }}>
                  <SearchIcon sx={{ position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)', height: 16, width: 16, color: "text.secondary" }} />
                  <Input
                    placeholder="Search actions, entities..."
                    value={filters.search}
                    onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                    sx={{ pl: '32px' }}
                  />
                </Box>
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Action</Label>
                <Select value={filters.action} onValueChange={(value) => setFilters({ ...filters, action: value })}>
                  <SelectTrigger><SelectValue placeholder="All actions" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">All actions</SelectItem>
                    {uniqueActions?.map((action) => (
                      <SelectItem key={action} value={action}>{action}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Entity Type</Label>
                <Select value={filters.entity_type} onValueChange={(value) => setFilters({ ...filters, entity_type: value })}>
                  <SelectTrigger><SelectValue placeholder="All types" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">All types</SelectItem>
                    {uniqueEntityTypes?.map((type) => (
                      <SelectItem key={type} value={type}>{type}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>User ID</Label>
                <Input placeholder="Filter by user ID" value={filters.user_id} onChange={(e) => setFilters({ ...filters, user_id: e.target.value })} />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Tenant ID</Label>
                <Input placeholder="Filter by tenant ID" value={filters.tenant_id} onChange={(e) => setFilters({ ...filters, tenant_id: e.target.value })} />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Date From</Label>
                <Input type="date" value={filters.dateFrom} onChange={(e) => setFilters({ ...filters, dateFrom: e.target.value })} />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Date To</Label>
                <Input type="date" value={filters.dateTo} onChange={(e) => setFilters({ ...filters, dateTo: e.target.value })} />
              </Box>
            </Box>
            {hasActiveFilters && (
              <Box sx={{ mt: 2 }}>
                <Button variant="outline" size="sm" onClick={clearFilters}>
                  <CloseIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  Clear Filters
                </Button>
              </Box>
            )}
          </CardContent>
        </Card>
      )}

      {/* Logs Table */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <DescriptionIcon sx={{ height: 20, width: 20 }} />
            {/* INV-TRUTH-001: `logs?.length || 0` published "(0)" — a count of the
                platform's audit trail — whenever the fetch failed. No count is
                shown until the rows actually arrive. */}
            Recent Activity{logs ? ` (${logs.length})` : ""}
          </CardTitle>
          <CardDescription>Platform-level actions and support access</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 6 }}>
              <CircularProgress sx={{ height: 32, width: 32 }} />
            </Box>
          ) : isLogsError ? (
            // A failed read renders as an error, never as an empty audit trail:
            // "no audit logs" is a security statement, and the cursor walk in
            // pagination.ts can also reject without any toast at all.
            <ErrorState error={logsError} retry={() => { void refetchLogs(); /* TanStack refetch/invalidate resolves instead of rejecting by default */ }} />
          ) : (
            <Box sx={{ overflowX: 'auto' }}>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Timestamp</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Entity</TableHead>
                    <TableHead>User</TableHead>
                    <TableHead>Tenant</TableHead>
                    <TableHead>IP Address</TableHead>
                    <TableHead>Details</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {!logs || logs.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
                        No audit logs found
                      </TableCell>
                    </TableRow>
                  ) : (
                    logs?.map((log) => (
                      <TableRow key={log.id} sx={{ cursor: 'pointer' }} onClick={() => setSelectedLog(log)}>
                        <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>
                          {format(new Date(log.created_at), "yyyy-MM-dd HH:mm:ss")}
                        </TableCell>
                        <TableCell><Badge variant="outline">{log.action}</Badge></TableCell>
                        <TableCell>
                          {log.entity_type && (
                            <Box>
                              <Box sx={{ fontWeight: 500 }}>{log.entity_type}</Box>
                              {log.entity_id && (
                                <Box sx={{ fontSize: '0.75rem', color: 'text.secondary', fontFamily: 'monospace' }}>
                                  {log.entity_id.slice(0, 8)}...
                                </Box>
                              )}
                            </Box>
                          )}
                        </TableCell>
                        <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>
                          {log.user_id ? log.user_id.slice(0, 8) + "..." : "System"}
                        </TableCell>
                        <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>
                          {log.tenant_id ? log.tenant_id.slice(0, 8) + "..." : "N/A"}
                        </TableCell>
                        <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>{log.ip_address || "N/A"}</TableCell>
                        <TableCell><Button variant="ghost" size="sm">View</Button></TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Detail Dialog */}
      <AuditLogDetailDialog selectedLog={selectedLog} onClose={() => setSelectedLog(null)} />
    </Box>
  );
}
