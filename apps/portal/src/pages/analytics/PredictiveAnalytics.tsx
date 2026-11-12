/** Predictive Analytics Dashboard — risk scoring, alerts, trend analysis */
import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import RefreshIcon from "@mui/icons-material/Refresh";
import CircularProgress from "@mui/material/CircularProgress";
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SupportCuesTab } from "./SupportCuesTab";
import { AlertCuesBanner, RiskAlertCuesList } from "./RiskAlertCuesList";
import { Progress } from "@/components/ui/progress";
import {
  useStudentRiskScores,
  useRiskAlerts,
  useBulkCalculateRiskScores,
} from "@/hooks/usePredictiveAnalytics";

import Box from "@mui/material/Box";
const riskColors: Record<string, string> = {
  critical: "error.main",
  high: "warning.main",
  moderate: "warning.main",
  low: "success.main",
};

// Build-decision: the risk-analytics backend (GET /analytics/risk/scores,
// GET /analytics/risk/alerts, POST /analytics/risk/calculate-bulk) is not yet
// built — every read/write here 404s. Gate the page behind this flag so the
// dead reads never fire and Recalculate All is disabled (Coming-soon).
const RISK_ANALYTICS_AVAILABLE = false;
// FR-007: GET /analytics/risk/alerts exists and returns review-required cues
// (no severity, score or level), so the alert cue list is read online-only.
const ALERT_CUES_AVAILABLE = true;

export default function PredictiveAnalytics() {
  const [activeTab, setActiveTab] = useState("overview");

  const { data: riskScores, isLoading: scoresLoading } = useStudentRiskScores(undefined, RISK_ANALYTICS_AVAILABLE);
  const { data: alerts, isLoading: alertsLoading, error: alertsError } = useRiskAlerts({ state: ["SUGGESTED", "UNDER_REVIEW"] }, ALERT_CUES_AVAILABLE);
  const bulkCalculateMutation = useBulkCalculateRiskScores();
  const isLoading = scoresLoading || alertsLoading;
  // Calculate stats
  const stats = {
    total: riskScores?.length || 0,
    critical: riskScores?.filter((s) => s.risk_level === "critical").length || 0,
    high: riskScores?.filter((s) => s.risk_level === "high").length || 0,
    moderate: riskScores?.filter((s) => s.risk_level === "medium").length || 0,
    low: riskScores?.filter((s) => s.risk_level === "low").length || 0,
    activeAlerts: alerts?.filter((a) => a.state === "SUGGESTED").length || 0,
  };

  const handleRecalculate = () => bulkCalculateMutation.mutate();

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress size={32} sx={{ color: 'primary.main' }} />
      </Box>
    );
  }

  // An alert-cue read failure is shown inside the alert cards only, so the
  // Support Cues tab stays usable (FR-007).
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <PageHeader title="Predictive Analytics" description="Monitor student risk scores, alerts, and performance trends" />
        <Button onClick={handleRecalculate} disabled={!RISK_ANALYTICS_AVAILABLE || bulkCalculateMutation.isPending}>
          <RefreshIcon sx={{ mr: 1, height: 16, width: 16 }} />
          {bulkCalculateMutation.isPending ? "Calculating..." : "Recalculate All"}
        </Button>
      </Box>

      {!RISK_ANALYTICS_AVAILABLE && (
        <Alert severity="info"><AlertTitle>Coming soon</AlertTitle>Predictive risk scoring and bulk recalculation are not yet available. This dashboard will be enabled once the analytics risk service ships.</Alert>
      )}

      {/* Risk Distribution Cards */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(5, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Students</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.total}</Box>
          </CardContent>
        </Card>
        <Card sx={{ borderLeft: 4, borderColor: 'error.main' }}>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'error.main' }}>Critical Risk</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'error.main' }}>{stats.critical}</Box>
          </CardContent>
        </Card>
        <Card sx={{ borderLeft: 4, borderColor: 'warning.main' }}>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'warning.main' }}>High Risk</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'warning.main' }}>{stats.high}</Box>
          </CardContent>
        </Card>
        <Card sx={{ borderLeft: 4, borderColor: 'warning.main' }}>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'warning.main' }}>Moderate</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'warning.main' }}>{stats.moderate}</Box>
          </CardContent>
        </Card>
        <Card sx={{ borderLeft: 4, borderColor: 'success.main' }}>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'success.main' }}>Low Risk</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'success.main' }}>{stats.low}</Box>
          </CardContent>
        </Card>
      </Box>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="alerts">
            Alerts
            {stats.activeAlerts > 0 && (
              <Badge variant="destructive" sx={{ ml: 1 }}>
                {stats.activeAlerts}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="students">Support Cues</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
            {/* Risk Distribution */}
            <Card>
              <CardHeader>
                <CardTitle>Risk Distribution</CardTitle>
                <CardDescription>Student risk score breakdown</CardDescription>
              </CardHeader>
              <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {["critical", "high", "moderate", "low"].map((level) => {
                  const count = stats[level as keyof typeof stats] as number;
                  const percent = stats.total > 0 ? (count / stats.total) * 100 : 0;
                  return (
                    <Box key={level} sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                        <Box component="span" sx={{ textTransform: 'capitalize' }}>{level}</Box>
                        <span>{count} ({percent.toFixed(1)}%)</span>
                      </Box>
                      <Progress value={percent} sx={{ height: 8, '& .MuiLinearProgress-bar': { bgcolor: riskColors[level] } }} />
                    </Box>
                  );
                })}
              </CardContent>
            </Card>

            {/* Recent alert cues (FR-007: review-required, never a risk finding) */}
            <Card>
              <CardHeader>
                <CardTitle>Recent alert cues</CardTitle>
                <CardDescription>Suggestions that need a person to review them</CardDescription>
              </CardHeader>
              <CardContent>
                {alertsError ? (
                  <Box component="p" sx={{ color: 'text.secondary' }}>Alert cues could not be loaded.</Box>
                ) : (
                  <RiskAlertCuesList alerts={(alerts ?? []).slice(0, 5)} compact />
                )}
              </CardContent>
            </Card>
          </Box>
        </TabsContent>

        {/* Alerts Tab: legacy alerts as review-required cues (FR-007) */}
        <TabsContent value="alerts">
          <Card>
            <CardHeader>
              <CardTitle>Alert cues - need your review</CardTitle>
              <CardDescription>Suggested and under-review cues from the older alert rule</CardDescription>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <AlertCuesBanner />
              {/* No review action here: the spec names none for legacy alert cues (deny by default). */}
              {alertsError ? (
                <ErrorState error={alertsError} title="Failed to load" message="Alert cues could not be loaded. Please try again." />
              ) : (
                <RiskAlertCuesList alerts={alerts ?? []} />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Support Cues Tab */}
        <TabsContent value="students">
          <SupportCuesTab />
        </TabsContent>
      </Tabs>
    </Box>
  );
}
