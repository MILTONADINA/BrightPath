/** Predictive Analytics Dashboard — risk scoring, alerts, trend analysis */
import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import WarningIcon from "@mui/icons-material/Warning";
import PersonIcon from "@mui/icons-material/Person";
import RefreshIcon from "@mui/icons-material/Refresh";
import CircularProgress from "@mui/material/CircularProgress";
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AtRiskStudentsTab } from "./AtRiskStudentsTab";
import { Progress } from "@/components/ui/progress";
import {
  useStudentRiskScores,
  useRiskAlerts,
  useBulkCalculateRiskScores,
  useAcknowledgeAlert,
} from "@/hooks/usePredictiveAnalytics";
import { format } from "date-fns";

import Box from "@mui/material/Box";
const riskColors: Record<string, string> = {
  critical: "error.main",
  high: "warning.main",
  moderate: "warning.main",
  low: "success.main",
};

const severityVariant: Record<string, "destructive" | "warning" | "secondary"> = {
  critical: "destructive",
  high: "warning",
  medium: "warning",
  low: "secondary",
};

// Backend not yet built; gate is false so reads never fire.
// Bridge type: UI expects overall_risk/attendance_risk/grade_risk;
// API returns risk_score/risk_level/factors. Cast through here until fixed.
const RISK_ANALYTICS_AVAILABLE = false;

export default function PredictiveAnalytics() {
  const [activeTab, setActiveTab] = useState("overview");

  const { data: _riskScoresRaw, isLoading: scoresLoading } = useStudentRiskScores(undefined, RISK_ANALYTICS_AVAILABLE);
  interface RiskBridge { overall_risk: string; attendance_risk: number; grade_risk?: number; assignment_risk?: number; id: string; }
  const riskScores: RiskBridge[] = (_riskScoresRaw as unknown as RiskBridge[]) ?? [];
  const { data: alerts, isLoading: alertsLoading, error, } = useRiskAlerts({ status: ["new", "acknowledged"] }, RISK_ANALYTICS_AVAILABLE);
  const bulkCalculateMutation = useBulkCalculateRiskScores();
  const acknowledgeMutation = useAcknowledgeAlert();
  const isLoading = scoresLoading || alertsLoading;
  // Calculate stats
  const stats = {
    total: riskScores?.length || 0,
    critical: riskScores?.filter((s) => s.overall_risk === "critical").length || 0,
    high: riskScores?.filter((s) => s.overall_risk === "high").length || 0,
    moderate: riskScores?.filter((s) => s.overall_risk === "moderate").length || 0,
    low: riskScores?.filter((s) => s.overall_risk === "low").length || 0,
    activeAlerts: alerts?.filter((a) => a.status === "new").length || 0,
  };

  const handleRecalculate = () => bulkCalculateMutation.mutate();
  const handleAcknowledge = (alertId: string) => acknowledgeMutation.mutate(alertId);

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress size={32} sx={{ color: 'primary.main' }} />
      </Box>
    );
  }

  // Error state
  if (error) {
    return (<ErrorState error={error} title="Failed to load" message="Please try again or contact support." />);
  }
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
          <TabsTrigger value="students">At-Risk Students</TabsTrigger>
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

            {/* Recent Alerts */}
            <Card>
              <CardHeader>
                <CardTitle>Recent Alerts</CardTitle>
                <CardDescription>Latest risk alerts requiring attention</CardDescription>
              </CardHeader>
              <CardContent>
                {alerts && alerts.length > 0 ? (
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                    {alerts.slice(0, 5).map((alert) => (
                      <Box key={alert.id} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, p: 1, border: 1, borderColor: 'divider', borderRadius: 1 }}>
                        <WarningIcon sx={{ height: 20, width: 20, color:
                          alert.severity === "critical" ? 'error.main' :
                          alert.severity === "high" ? 'warning.main' : 'warning.main'
                        }} />
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{alert.title}</Box>
                          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                            {alert.students?.first_name} {alert.students?.last_name}
                          </Box>
                        </Box>
                        <Badge variant={severityVariant[alert.severity] || "secondary"}>
                          {alert.severity}
                        </Badge>
                      </Box>
                    ))}
                  </Box>
                ) : (
                  <Box component="p" sx={{ textAlign: 'center', color: 'text.secondary', py: 2 }}>No active alerts</Box>
                )}
              </CardContent>
            </Card>
          </Box>
        </TabsContent>

        {/* Alerts Tab */}
        <TabsContent value="alerts">
          <Card>
            <CardHeader>
              <CardTitle>Risk Alerts</CardTitle>
              <CardDescription>All active and acknowledged alerts</CardDescription>
            </CardHeader>
            <CardContent>
              {alerts && alerts.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead>Alert</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Severity</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {alerts.map((alert) => (
                      <TableRow key={alert.id}>
                        <TableCell>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <PersonIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                            <span>{alert.students?.first_name} {alert.students?.last_name}</span>
                          </Box>
                        </TableCell>
                        <TableCell sx={{ fontWeight: 500 }}>{alert.title}</TableCell>
                        <TableCell sx={{ textTransform: 'capitalize' }}>{alert.alert_type?.replace("_", " ")}</TableCell>
                        <TableCell>
                          <Badge variant={severityVariant[alert.severity] || "secondary"}>
                            {alert.severity}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={alert.status === "new" ? "destructive" : "secondary"}>
                            {alert.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {alert.created_at ? format(new Date(alert.created_at), "MMM d, yyyy") : "-"}
                        </TableCell>
                        <TableCell>
                          {alert.status === "new" && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleAcknowledge(alert.id)}
                            >
                              Acknowledge
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
                  <WarningIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
                  <p>No alerts to display</p>
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* At-Risk Students Tab */}
        <TabsContent value="students">
          <AtRiskStudentsTab riskScores={riskScores} />
        </TabsContent>
      </Tabs>
    </Box>
  );
}
