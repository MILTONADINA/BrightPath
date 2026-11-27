/**
 * Hook for risk analytics data queries and alert mutation logic
 */

import { useState } from "react";
import {
  useRiskDashboardStats,
  useStudentRiskScores,
  useRiskAlerts,
  useAcknowledgeAlert,
  useResolveAlert,
  useDismissAlert,
  useBulkCalculateRiskScores,
  type RiskLevel,
  type RiskAlert,
} from "@/hooks/usePredictiveAnalytics";

export function useRiskAnalytics() {
  const [selectedRiskLevel, setSelectedRiskLevel] = useState<RiskLevel | "all">(
    "all"
  );
  const [resolveDialogOpen, setResolveDialogOpen] = useState(false);
  const [selectedAlert, setSelectedAlert] = useState<RiskAlert | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState("");

  // Queries
  const { data: stats, isLoading: statsLoading } = useRiskDashboardStats();
  const { data: riskScores, isLoading: scoresLoading } = useStudentRiskScores({
    riskLevel: selectedRiskLevel === "all" ? undefined : selectedRiskLevel,
  });
  // Open alert cues (FR-007): suggested or under review, never a risk finding.
  const { data: alerts, isLoading: alertsLoading } = useRiskAlerts({
    state: ["SUGGESTED", "UNDER_REVIEW"],
  });

  // Mutations
  const acknowledgeAlert = useAcknowledgeAlert();
  const resolveAlert = useResolveAlert();
  const dismissAlert = useDismissAlert();
  const bulkCalculate = useBulkCalculateRiskScores();

  const handleResolve = () => {
    if (!selectedAlert) return;
    resolveAlert.mutate(
      { alertId: selectedAlert.alertId, notes: resolutionNotes },
      {
        onSuccess: () => {
          setResolveDialogOpen(false);
          setSelectedAlert(null);
          setResolutionNotes("");
        },
      }
    );
  };

  return {
    // Filter state
    selectedRiskLevel,
    setSelectedRiskLevel,
    // Query data
    stats,
    statsLoading,
    riskScores,
    scoresLoading,
    alerts,
    alertsLoading,
    // Resolve dialog state
    resolveDialogOpen,
    setResolveDialogOpen,
    selectedAlert,
    setSelectedAlert,
    resolutionNotes,
    setResolutionNotes,
    handleResolve,
    // Mutations
    acknowledgeAlert,
    resolveAlert,
    dismissAlert,
    bulkCalculate,
  };
}

export type { RiskLevel, RiskAlert };
export { type StudentRiskScore } from "@/hooks/usePredictiveAnalytics";
