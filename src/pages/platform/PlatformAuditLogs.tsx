/**
 * Platform Admin Audit Log Viewer
 * Comprehensive audit log viewer with filtering, search, and export
 */

import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import CloseIcon from "@mui/icons-material/Close";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import FilterListIcon from "@mui/icons-material/FilterList";
import SearchIcon from "@mui/icons-material/Search";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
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

interface AuditLogEntry {
  id: string;
  tenant_id: string;
  user_id: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  metadata: Record<string, unknown> | null;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
}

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
  const [selectedLog, setSelectedLog] = useState<AuditLogEntry | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  const { data: logs, isLoading } = useQuery({
    queryKey: ["platform-audit-logs", filters],
    queryFn: async () => {
      let query = supabase
        .from("audit_logs")
        .select(
          `
          id,
          tenant_id,
          user_id,
          action,
          entity_type,
          entity_id,
          old_values,
          new_values,
          metadata,
          ip_address,
          user_agent,
          created_at,
          tenants:tenant_id(name)
        `
        )
        .order("created_at", { ascending: false })
        .limit(500);

      if (filters.action) {
        query = query.eq("action", filters.action);
      }
      if (filters.entity_type) {
        query = query.eq("entity_type", filters.entity_type);
      }
      if (filters.tenant_id) {
        query = query.eq("tenant_id", filters.tenant_id);
      }
      if (filters.user_id) {
        query = query.eq("user_id", filters.user_id);
      }
      if (filters.dateFrom) {
        query = query.gte("created_at", filters.dateFrom);
      }
      if (filters.dateTo) {
        query = query.lte("created_at", filters.dateTo);
      }
      if (filters.search) {
        query = query.or(
          `action.ilike.%${filters.search}%,entity_type.ilike.%${filters.search}%`
        );
      }

      const { data, error } = await query;

      if (error) throw error;
      return (data || []) as AuditLogEntry[];
    },
  });

  // Get unique values for filter dropdowns
  const { data: uniqueActions } = useQuery({
    queryKey: ["audit-log-actions"],
    queryFn: async () => {
      const { data } = await supabase
        .from("audit_logs")
        .select("action")
        .order("action");

      const actions = new Set(data?.map((log) => log.action) || []);
      return Array.from(actions).sort();
    },
  });

  const { data: uniqueEntityTypes } = useQuery({
    queryKey: ["audit-log-entity-types"],
    queryFn: async () => {
      const { data } = await supabase
        .from("audit_logs")
        .select("entity_type")
        .not("entity_type", "is", null);

      const types = new Set(
        data?.map((log) => log.entity_type).filter(Boolean) || []
      );
      return Array.from(types).sort();
    },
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
    } catch (error) {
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
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Audit Logs</h1>
          <p className="text-muted-foreground">
            Platform actions, impersonation trails, and system changes
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => setShowFilters(!showFilters)}
          >
            <FilterListIcon className="mr-2 h-4 w-4" />
            Filters
            {hasActiveFilters && (
              <Badge variant="destructive" className="ml-2">
                {Object.values(filters).filter((v) => v !== "").length}
              </Badge>
            )}
          </Button>
          <Button onClick={handleExport} disabled={!logs || logs.length === 0}>
            <DownloadIcon className="mr-2 h-4 w-4" />
            Export
          </Button>
        </div>
      </div>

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
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Search</Label>
                <div className="relative">
                  <SearchIcon className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search actions, entities..."
                    value={filters.search}
                    onChange={(e) =>
                      setFilters({ ...filters, search: e.target.value })
                    }
                    className="pl-8"
                  />
                </div>
              </div>

              <div className="space-y-2">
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
              </div>

              <div className="space-y-2">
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
              </div>

              <div className="space-y-2">
                <Label>User ID</Label>
                <Input
                  placeholder="Filter by user ID"
                  value={filters.user_id}
                  onChange={(e) =>
                    setFilters({ ...filters, user_id: e.target.value })
                  }
                />
              </div>

              <div className="space-y-2">
                <Label>Tenant ID</Label>
                <Input
                  placeholder="Filter by tenant ID"
                  value={filters.tenant_id}
                  onChange={(e) =>
                    setFilters({ ...filters, tenant_id: e.target.value })
                  }
                />
              </div>

              <div className="space-y-2">
                <Label>Date From</Label>
                <Input
                  type="date"
                  value={filters.dateFrom}
                  onChange={(e) =>
                    setFilters({ ...filters, dateFrom: e.target.value })
                  }
                />
              </div>

              <div className="space-y-2">
                <Label>Date To</Label>
                <Input
                  type="date"
                  value={filters.dateTo}
                  onChange={(e) =>
                    setFilters({ ...filters, dateTo: e.target.value })
                  }
                />
              </div>
            </div>
            {hasActiveFilters && (
              <div className="mt-4">
                <Button variant="outline" size="sm" onClick={clearFilters}>
                  <CloseIcon className="mr-2 h-4 w-4" />
                  Clear Filters
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Logs Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <DescriptionIcon className="h-5 w-5" />
            Recent Activity ({logs?.length || 0})
          </CardTitle>
          <CardDescription>
            Platform-level actions and support access
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <CircularProgress className="h-8 w-8 animate-spin" />
            </div>
          ) : (
            <div className="overflow-x-auto">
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
                        className="text-center py-12 text-muted-foreground"
                      >
                        No audit logs found
                      </TableCell>
                    </TableRow>
                  ) : (
                    logs?.map((log) => (
                      <TableRow
                        key={log.id}
                        className="cursor-pointer"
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
                            <div>
                              <div className="font-medium">
                                {log.entity_type}
                              </div>
                              {log.entity_id && (
                                <div className="text-xs text-muted-foreground font-mono">
                                  {log.entity_id.slice(0, 8)}...
                                </div>
                              )}
                            </div>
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
            </div>
          )}
        </CardContent>
      </Card>

      {/* Detail Dialog */}
      <Dialog open={!!selectedLog} onOpenChange={() => setSelectedLog(null)}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Audit Log Details</DialogTitle>
            <DialogDescription>
              Complete information about this audit log entry
            </DialogDescription>
          </DialogHeader>
          {selectedLog && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-xs text-muted-foreground">
                    Timestamp
                  </Label>
                  <p className="font-mono text-sm">
                    {format(new Date(selectedLog.created_at), "PPpp")}
                  </p>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">
                    Action
                  </Label>
                  <Badge>{selectedLog.action}</Badge>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">
                    Entity Type
                  </Label>
                  <p>{selectedLog.entity_type || "N/A"}</p>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">
                    Entity ID
                  </Label>
                  <p className="font-mono text-sm">
                    {selectedLog.entity_id || "N/A"}
                  </p>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">
                    User ID
                  </Label>
                  <p className="font-mono text-sm">
                    {selectedLog.user_id || "System"}
                  </p>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">
                    Tenant ID
                  </Label>
                  <p className="font-mono text-sm">
                    {selectedLog.tenant_id || "N/A"}
                  </p>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">
                    IP Address
                  </Label>
                  <p className="font-mono text-sm">
                    {selectedLog.ip_address || "N/A"}
                  </p>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">
                    User Agent
                  </Label>
                  <p className="text-sm">{selectedLog.user_agent || "N/A"}</p>
                </div>
              </div>

              {selectedLog.old_values &&
                Object.keys(selectedLog.old_values).length > 0 && (
                  <div>
                    <Label className="text-xs text-muted-foreground">
                      Old Values
                    </Label>
                    <pre className="mt-1 p-3 bg-muted rounded-md text-xs overflow-x-auto">
                      {JSON.stringify(selectedLog.old_values, null, 2)}
                    </pre>
                  </div>
                )}

              {selectedLog.new_values &&
                Object.keys(selectedLog.new_values).length > 0 && (
                  <div>
                    <Label className="text-xs text-muted-foreground">
                      New Values
                    </Label>
                    <pre className="mt-1 p-3 bg-muted rounded-md text-xs overflow-x-auto">
                      {JSON.stringify(selectedLog.new_values, null, 2)}
                    </pre>
                  </div>
                )}

              {selectedLog.metadata &&
                Object.keys(selectedLog.metadata).length > 0 && (
                  <div>
                    <Label className="text-xs text-muted-foreground">
                      Metadata
                    </Label>
                    <pre className="mt-1 p-3 bg-muted rounded-md text-xs overflow-x-auto">
                      {JSON.stringify(selectedLog.metadata, null, 2)}
                    </pre>
                  </div>
                )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
