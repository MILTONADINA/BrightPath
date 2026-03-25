/**
 * Platform Admin Audit Log Viewer
 * Comprehensive audit log viewer with filtering, search, and export
 */

import { useState } from "react";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import CloseIcon from "@mui/icons-material/Close";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import FilterListIcon from "@mui/icons-material/FilterList";
import SearchIcon from "@mui/icons-material/Search";
import { useQuery } from "@tanstack/react-query";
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
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { downloadBlob } from "@/lib/utils/download";
import {
  fetchPlatformAuditLogsFiltered,
  fetchAuditLogUniqueActions,
  fetchAuditLogUniqueEntityTypes,
  type PlatformAuditLogEntry,
} from "@/lib/api/platform";

export default function PlatformAuditLogs() {
  const [filters, setFilters] = useState({
    action: "",
    entity_type: "",
    tenant_id: "",
    user_id: "",
    dateFrom: "",
    dateTo: "",
    search: "",
  });
  const [selectedLog, setSelectedLog] = useState<PlatformAuditLogEntry | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  const { data: logs, isLoading } = useQuery({
    queryKey: ["platform-audit-logs", filters],
    queryFn: () => fetchPlatformAuditLogsFiltered(filters),
  });

  const { data: uniqueActions } = useQuery({
    queryKey: ["audit-log-actions"],
    queryFn: () => fetchAuditLogUniqueActions(),
  });

  const { data: uniqueEntityTypes } = useQuery({
    queryKey: ["audit-log-entity-types"],
    queryFn: () => fetchAuditLogUniqueEntityTypes(),
  });

  const handleExport = async () => {
    try {
      const csvRows = [
        [
          "Timestamp",
          "Action",
          "Entity Type",
          "Entity ID",
          "User ID",
          "Tenant ID",
          "IP Address",
          "User Agent",
        ].join(","),
      ];

      logs?.forEach((log) => {
        csvRows.push(
          [
            log.created_at,
            log.action,
            log.entity_type || "",
            log.entity_id || "",
            log.user_id || "",
            log.tenant_id || "",
            log.ip_address || "",
            log.user_agent || "",
          ].join(",")
        );
      });

      const csvContent = csvRows.join("\n");
      const blob = new Blob([csvContent], { type: "text/csv" });
      downloadBlob(blob, `audit-logs-${format(new Date(), "yyyy-MM-dd")}.csv`);

      toast.success("Audit logs exported successfully");
    } catch (_error) {
      toast.error("Failed to export audit logs");
    }
  };

  const clearFilters = () => {
    setFilters({
      action: "",
      entity_type: "",
      tenant_id: "",
      user_id: "",
      dateFrom: "",
      dateTo: "",
      search: "",
    });
  };

  const hasActiveFilters = Object.values(filters).some((v) => v !== "");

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
          <Button
            variant="outline"
            onClick={() => setShowFilters(!showFilters)}
          >
            <FilterListIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Filters
            {hasActiveFilters && (
              <Badge variant="destructive" sx={{ ml: 1 }}>
                {Object.values(filters).filter((v) => v !== "").length}
              </Badge>
            )}
          </Button>
          <Button onClick={handleExport} disabled={!logs || logs.length === 0}>
            <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Export
          </Button>
        </Box>
      </Box>

      {/* Filters */}
      {showFilters && (
        <Card>
          <CardHeader>
            <CardTitle>Filter Logs</CardTitle>
            <CardDescription>
              Narrow down audit logs by various criteria
            </CardDescription>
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
                    onChange={(e) =>
                      setFilters({ ...filters, search: e.target.value })
                    }
                    sx={{ pl: '32px' }}
                  />
                </Box>
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Action</Label>
                <Select
                  value={filters.action}
                  onValueChange={(value) =>
                    setFilters({ ...filters, action: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="All actions" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">All actions</SelectItem>
                    {uniqueActions?.map((action) => (
                      <SelectItem key={action} value={action}>
                        {action}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Entity Type</Label>
                <Select
                  value={filters.entity_type}
                  onValueChange={(value) =>
                    setFilters({ ...filters, entity_type: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="All types" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">All types</SelectItem>
                    {uniqueEntityTypes?.map((type) => (
                      <SelectItem key={type} value={type}>
                        {type}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>User ID</Label>
                <Input
                  placeholder="Filter by user ID"
                  value={filters.user_id}
                  onChange={(e) =>
                    setFilters({ ...filters, user_id: e.target.value })
                  }
                />
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Tenant ID</Label>
                <Input
                  placeholder="Filter by tenant ID"
                  value={filters.tenant_id}
                  onChange={(e) =>
                    setFilters({ ...filters, tenant_id: e.target.value })
                  }
                />
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Date From</Label>
                <Input
                  type="date"
                  value={filters.dateFrom}
                  onChange={(e) =>
                    setFilters({ ...filters, dateFrom: e.target.value })
                  }
                />
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Date To</Label>
                <Input
                  type="date"
                  value={filters.dateTo}
                  onChange={(e) =>
                    setFilters({ ...filters, dateTo: e.target.value })
                  }
                />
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
            Recent Activity ({logs?.length || 0})
          </CardTitle>
          <CardDescription>
            Platform-level actions and support access
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 6 }}>
              <CircularProgress className="animate-spin" sx={{ height: 32, width: 32 }} />
            </Box>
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
                  {logs?.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={7}
                        className="text-muted-foreground" sx={{ textAlign: 'center', py: 6 }}
                      >
                        No audit logs found
                      </TableCell>
                    </TableRow>
                  ) : (
                    logs?.map((log) => (
                      <TableRow
                        key={log.id}
                        sx={{ cursor: 'pointer' }}
                        onClick={() => setSelectedLog(log)}
                      >
                        <TableCell className="font-mono text-sm">
                          {format(
                            new Date(log.created_at),
                            "yyyy-MM-dd HH:mm:ss"
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{log.action}</Badge>
                        </TableCell>
                        <TableCell>
                          {log.entity_type && (
                            <Box>
                              <Box sx={{ fontWeight: 500 }}>
                                {log.entity_type}
                              </Box>
                              {log.entity_id && (
                                <Box sx={{ fontSize: '0.75rem', color: 'text.secondary', fontFamily: 'monospace' }}>
                                  {log.entity_id.slice(0, 8)}...
                                </Box>
                              )}
                            </Box>
                          )}
                        </TableCell>
                        <TableCell className="font-mono text-sm">
                          {log.user_id
                            ? log.user_id.slice(0, 8) + "..."
                            : "System"}
                        </TableCell>
                        <TableCell className="font-mono text-sm">
                          {log.tenant_id
                            ? log.tenant_id.slice(0, 8) + "..."
                            : "N/A"}
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {log.ip_address || "N/A"}
                        </TableCell>
                        <TableCell>
                          <Button variant="ghost" size="sm">
                            View
                          </Button>
                        </TableCell>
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
      <Dialog open={!!selectedLog} onOpenChange={() => setSelectedLog(null)}>
        <DialogContent className="max-w-4xl max-h-[80vh]" sx={{ overflowY: 'auto' }}>
          <DialogHeader>
            <DialogTitle>Audit Log Details</DialogTitle>
            <DialogDescription>
              Complete information about this audit log entry
            </DialogDescription>
          </DialogHeader>
          {selectedLog && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
                <Box>
                  <Label className="text-xs text-muted-foreground">
                    Timestamp
                  </Label>
                  <Box component="p" sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>
                    {format(new Date(selectedLog.created_at), "PPpp")}
                  </Box>
                </Box>
                <Box>
                  <Label className="text-xs text-muted-foreground">
                    Action
                  </Label>
                  <Badge>{selectedLog.action}</Badge>
                </Box>
                <Box>
                  <Label className="text-xs text-muted-foreground">
                    Entity Type
                  </Label>
                  <Box component="p">{selectedLog.entity_type || "N/A"}</Box>
                </Box>
                <Box>
                  <Label className="text-xs text-muted-foreground">
                    Entity ID
                  </Label>
                  <Box component="p" sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>
                    {selectedLog.entity_id || "N/A"}
                  </Box>
                </Box>
                <Box>
                  <Label className="text-xs text-muted-foreground">
                    User ID
                  </Label>
                  <Box component="p" sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>
                    {selectedLog.user_id || "System"}
                  </Box>
                </Box>
                <Box>
                  <Label className="text-xs text-muted-foreground">
                    Tenant ID
                  </Label>
                  <Box component="p" sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>
                    {selectedLog.tenant_id || "N/A"}
                  </Box>
                </Box>
                <Box>
                  <Label className="text-xs text-muted-foreground">
                    IP Address
                  </Label>
                  <Box component="p" sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>
                    {selectedLog.ip_address || "N/A"}
                  </Box>
                </Box>
                <Box>
                  <Label className="text-xs text-muted-foreground">
                    User Agent
                  </Label>
                  <Box component="p" sx={{ fontSize: '0.875rem' }}>{selectedLog.user_agent || "N/A"}</Box>
                </Box>
              </Box>

              {selectedLog.old_values &&
                Object.keys(selectedLog.old_values).length > 0 && (
                  <Box>
                    <Label className="text-xs text-muted-foreground">
                      Old Values
                    </Label>
                    <Box component="pre" sx={{ mt: 0.5, p: 1.5, bgcolor: 'action.hover', borderRadius: 1, fontSize: '0.75rem', overflowX: 'auto' }}>
                      {JSON.stringify(selectedLog.old_values, null, 2)}
                    </Box>
                  </Box>
                )}

              {selectedLog.new_values &&
                Object.keys(selectedLog.new_values).length > 0 && (
                  <Box>
                    <Label className="text-xs text-muted-foreground">
                      New Values
                    </Label>
                    <Box component="pre" sx={{ mt: 0.5, p: 1.5, bgcolor: 'action.hover', borderRadius: 1, fontSize: '0.75rem', overflowX: 'auto' }}>
                      {JSON.stringify(selectedLog.new_values, null, 2)}
                    </Box>
                  </Box>
                )}

              {selectedLog.metadata &&
                Object.keys(selectedLog.metadata).length > 0 && (
                  <Box>
                    <Label className="text-xs text-muted-foreground">
                      Metadata
                    </Label>
                    <Box component="pre" sx={{ mt: 0.5, p: 1.5, bgcolor: 'action.hover', borderRadius: 1, fontSize: '0.75rem', overflowX: 'auto' }}>
                      {JSON.stringify(selectedLog.metadata, null, 2)}
                    </Box>
                  </Box>
                )}
            </Box>
          )}
        </DialogContent>
      </Dialog>
    </Box>
  );
}
