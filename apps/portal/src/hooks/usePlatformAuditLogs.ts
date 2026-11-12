/**
 * Hook for platform audit log data fetching, filtering, and export
 */

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { exportAuditSnapshot } from "@/lib/tenant-isolation/audit-snapshot-export";
import { asTenantIsolationError } from "@/lib/api/tenant-isolation-errors";
import { toControlPlaneAuditFilters } from "@/lib/api/platform/control-plane-audit";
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

function newExportIntentId(): string {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}`;
}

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

  // Feature 37 FR-009 / FR-002: an export claims a complete cohort, so it is
  // built from one bound snapshot (POST /audit/search/snapshots), never from
  // the loaded live page. Expired, drifted or offline means no file at all.
  const handleExport = async () => {
    try {
      const snapshot = await exportAuditSnapshot(
        toControlPlaneAuditFilters(filters),
        newExportIntentId(),
        "audit-logs",
      );
      toast.success(`Exported ${snapshot.cohort_count} control-plane record(s) from one snapshot`);
    } catch (error) {
      const kind = asTenantIsolationError(error).kind;
      if (kind === "OFFLINE") toast.error("You are offline; nothing was saved or exported");
      else if (kind === "SNAPSHOT_EXPIRED") toast.error("The snapshot expired before every page was read; nothing was exported. Export again.");
      else toast.error("Failed to export audit logs");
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
