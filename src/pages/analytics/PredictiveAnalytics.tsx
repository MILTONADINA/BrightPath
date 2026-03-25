/**
 * Predictive Analytics Dashboard
 * Risk scoring, alerts, and trend analysis for student performance
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import WarningIcon from "@mui/icons-material/Warning";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import PersonIcon from "@mui/icons-material/Person";
import RefreshIcon from "@mui/icons-material/Refresh";
import CircularProgress from "@mui/material/CircularProgress";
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
import { Progress } from "@/components/ui/progress";
import {
  useStudentRiskScores,
  useRiskAlerts,
  useBulkCalculateRiskScores,
  useAcknowledgeAlert,
} from "@/hooks/usePredictiveAnalytics";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

const riskColors: Record<string, string> = {
  critical: "bg-red-500",
  high: "bg-orange-500",
  moderate: "bg-yellow-500",
  low: "bg-green-500",
};

const riskBadgeColors: Record<string, string> = {
  critical: "bg-red-100 text-red-800",
  high: "bg-orange-100 text-orange-800",
  moderate: "bg-yellow-100 text-yellow-800",
  low: "bg-green-100 text-green-800",
};

const severityColors: Record<string, string> = {
  critical: "bg-red-100 text-red-800",
  high: "bg-orange-100 text-orange-800",
  medium: "bg-yellow-100 text-yellow-800",
  low: "bg-blue-100 text-blue-800",
};

export default function PredictiveAnalytics() {
  const { t } = useTranslation('pages');
  const [activeTab, setActiveTab] = useState("overview");

  const { data: riskScores, isLoading: riskScoresLoading, error: riskScoresError } = useStudentRiskScores();
  const { data: alerts, isLoading: alertsLoading, error: alertsError } = useRiskAlerts({ status: ["active", "acknowledged"] });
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
    activeAlerts: alerts?.filter((a) => a.status === "active").length || 0,
  };

  const handleRecalculate = () => {
    bulkCalculateMutation.mutate();
  };

  const handleAcknowledge = (alertId: string) => {
    acknowledgeMutation.mutate(alertId);
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} />
      </Box>
    );
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <PageHeader
          title="Predictive Analytics"
          description="Monitor student risk scores, alerts, and performance trends"
        />
        <Button onClick={handleRecalculate} disabled={bulkCalculateMutation.isPending}>
          <RefreshIcon sx={{ mr: 1, height: 16, width: 16 }} />
          {bulkCalculateMutation.isPending ? "Calculating..." : "Recalculate All"}
        </Button>
      </Box>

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
        <Card className="border-l-4 border-l-red-500">
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'error.main' }}>Critical Risk</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{stats.critical}</Box>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-orange-500">
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'warning.main' }}>High Risk</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{stats.high}</Box>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-yellow-500">
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'warning.main' }}>Moderate</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{stats.moderate}</Box>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-green-500">
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'success.main' }}>Low Risk</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{stats.low}</Box>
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
                      <Progress value={percent} className={`h-2 ${riskColors[level]}`} />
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
                        <WarningIcon className={`h-5 w-5 ${
                          alert.severity === "critical" ? "text-red-500" : 
                          alert.severity === "high" ? "text-orange-500" : "text-yellow-500"
                        }`} />
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{alert.title}</Box>
                          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                            {alert.students?.first_name} {alert.students?.last_name}
                          </Box>
                        </Box>
                        <Badge className={severityColors[alert.severity] || "bg-gray-100"}>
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
                          <Badge className={severityColors[alert.severity] || "bg-gray-100"}>
                            {alert.severity}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={alert.status === "active" ? "destructive" : "secondary"}>
                            {alert.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {alert.created_at ? format(new Date(alert.created_at), "MMM d, yyyy") : "-"}
                        </TableCell>
                        <TableCell>
                          {alert.status === "active" && (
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
          <Card>
            <CardHeader>
              <CardTitle>At-Risk Students</CardTitle>
              <CardDescription>Students with high or critical risk scores</CardDescription>
            </CardHeader>
            <CardContent>
              {riskScores && riskScores.filter((s) => ["critical", "high"].includes(s.overall_risk)).length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead>Class</TableHead>
                      <TableHead sx={{ textAlign: 'center' }}>Overall</TableHead>
                      <TableHead sx={{ textAlign: 'center' }}>Attendance</TableHead>
                      <TableHead sx={{ textAlign: 'center' }}>Grades</TableHead>
                      <TableHead sx={{ textAlign: 'center' }}>Assignments</TableHead>
                      <TableHead>Last Updated</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {riskScores
                      .filter((s) => ["critical", "high"].includes(s.overall_risk))
                      .map((score) => (
                        <TableRow key={score.id}>
                          <TableCell>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              <PersonIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                              <Box component="span" sx={{ fontWeight: 500 }}>
                                {score.students?.first_name} {score.students?.last_name}
                              </Box>
                            </Box>
                          </TableCell>
                          <TableCell>{score.students?.class?.name || "-"}</TableCell>
                          <TableCell sx={{ textAlign: 'center' }}>
                            <Badge className={riskBadgeColors[score.overall_risk]}>
                              {score.overall_risk}
                            </Badge>
                          </TableCell>
                          <TableCell sx={{ textAlign: 'center' }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.5 }}>
                              {score.attendance_risk > 60 ? (
                                <TrendingDownIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
                              ) : (
                                <TrendingUpIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                              )}
                              <span>{score.attendance_risk}%</span>
                            </Box>
                          </TableCell>
                          <TableCell sx={{ textAlign: 'center' }}>{score.grade_risk}%</TableCell>
                          <TableCell sx={{ textAlign: 'center' }}>{score.assignment_risk}%</TableCell>
                          <TableCell>
                            {score.updated_at
                              ? format(new Date(score.updated_at), "MMM d, yyyy")
                              : "-"}
                          </TableCell>
                        </TableRow>
                      ))}
                  </TableBody>
                </Table>
              ) : (
                <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
                  <PersonIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
                  <p>No high-risk students found</p>
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
