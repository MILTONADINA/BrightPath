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
    uniqueActions,
    uniqueEntityTypes,
    handleExport,
    clearFilters,
    hasActiveFilters,
  };
}
