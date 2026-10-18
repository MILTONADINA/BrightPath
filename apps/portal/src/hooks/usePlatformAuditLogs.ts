/**
 * Hook for platform audit log data fetching, filtering, and export
 */

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { toast } from "sonner";
import { downloadBlob } from "@/lib/utils/download";
import { neutralizeSpreadsheetValue } from "@/lib/spreadsheet-safe";
import {
  fetchPlatformAuditLogsFiltered,
  fetchAuditLogUniqueActions,
  fetchAuditLogUniqueEntityTypes,
  type PlatformAuditLogEntry,
} from "@/lib/api/platform";

export interface AuditLogFilters {
  action: string;
  entity_type: string;
  tenant_id: string;
  user_id: string;
  dateFrom: string;
  dateTo: string;
  search: string;
}

const EMPTY_FILTERS: AuditLogFilters = {
  action: "",
  entity_type: "",
  tenant_id: "",
  user_id: "",
  dateFrom: "",
  dateTo: "",
  search: "",
};

export function usePlatformAuditLogs() {
  const [filters, setFilters] = useState<AuditLogFilters>({ ...EMPTY_FILTERS });
  const [selectedLog, setSelectedLog] = useState<PlatformAuditLogEntry | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  // INV-TRUTH-001: the query's rejection has to leave this hook, or the page
  // literally cannot tell an outage from an empty audit trail. Dropping `error`
  // here is what let PlatformAuditLogs render "Recent Activity (0)" over a blank
  // table when /platform/audit-logs/search 5xx'd or the cursor walk aborted.
  const {
    data: logs,
    isLoading,
    isError: isLogsError,
    error: logsError,
    refetch: refetchLogs,
  } = useQuery({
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
    // INV-TRUTH-001: never hand an operator a header-only CSV and call it an
    // export. Without loaded rows there is nothing to export, and "exported
    // successfully" would be a false statement about the audit trail.
    if (!logs) {
      toast.error("Audit logs are not loaded — nothing to export");
      return;
    }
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
          ]
            .map(neutralizeSpreadsheetValue)
            .join(",")
        );
      });

      const csvContent = csvRows.join("\n");
      const blob = new Blob([csvContent], { type: "text/csv" });
      downloadBlob(blob, `audit-logs-${format(new Date(), "yyyy-MM-dd")}.csv`);

      toast.success("Audit logs exported successfully");
    } catch {
      toast.error("Failed to export audit logs");
    }
  };

  const clearFilters = () => {
    setFilters({ ...EMPTY_FILTERS });
  };

  const hasActiveFilters = Object.values(filters).some((v) => v !== "");

  const toggleFilters = () => setShowFilters((prev) => !prev);

  return {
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
  };
}
