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
      <div className="flex items-center justify-center min-h-[400px]">
        <CircularProgress className="h-8 w-8 animate-spin text-primary" />
      </div>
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
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader
          title="Predictive Analytics"
          description="Monitor student risk scores, alerts, and performance trends"
        />
        <Button onClick={handleRecalculate} disabled={bulkCalculateMutation.isPending}>
          <RefreshIcon className="mr-2 h-4 w-4" />
          {bulkCalculateMutation.isPending ? "Calculating..." : "Recalculate All"}
        </Button>
      </div>

      {/* Risk Distribution Cards */}
      <div className="grid gap-4 md:grid-cols-5">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Students</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.total}</div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-red-500">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-red-600">Critical Risk</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">{stats.critical}</div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-orange-500">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-orange-600">High Risk</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">{stats.high}</div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-yellow-500">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-yellow-600">Moderate</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">{stats.moderate}</div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-green-500">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-green-600">Low Risk</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{stats.low}</div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="alerts">
            Alerts
            {stats.activeAlerts > 0 && (
              <Badge variant="destructive" className="ml-2">
                {stats.activeAlerts}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="students">At-Risk Students</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {/* Risk Distribution */}
            <Card>
              <CardHeader>
                <CardTitle>Risk Distribution</CardTitle>
                <CardDescription>Student risk score breakdown</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {["critical", "high", "moderate", "low"].map((level) => {
                  const count = stats[level as keyof typeof stats] as number;
                  const percent = stats.total > 0 ? (count / stats.total) * 100 : 0;
                  return (
                    <div key={level} className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="capitalize">{level}</span>
                        <span>{count} ({percent.toFixed(1)}%)</span>
                      </div>
                      <Progress value={percent} className={`h-2 ${riskColors[level]}`} />
                    </div>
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
                  <div className="space-y-3">
                    {alerts.slice(0, 5).map((alert) => (
                      <div key={alert.id} className="flex items-start gap-3 p-2 border rounded">
                        <WarningIcon className={`h-5 w-5 ${
                          alert.severity === "critical" ? "text-red-500" : 
                          alert.severity === "high" ? "text-orange-500" : "text-yellow-500"
                        }`} />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{alert.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {alert.students?.first_name} {alert.students?.last_name}
                          </p>
                        </div>
                        <Badge className={severityColors[alert.severity] || "bg-gray-100"}>
                          {alert.severity}
                        </Badge>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-center text-muted-foreground py-4">No active alerts</p>
                )}
              </CardContent>
            </Card>
          </div>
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
                          <div className="flex items-center gap-2">
                            <PersonIcon className="h-4 w-4 text-muted-foreground" />
                            <span>{alert.students?.first_name} {alert.students?.last_name}</span>
                          </div>
                        </TableCell>
                        <TableCell className="font-medium">{alert.title}</TableCell>
                        <TableCell className="capitalize">{alert.alert_type?.replace("_", " ")}</TableCell>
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
                <div className="text-center py-12 text-muted-foreground">
                  <WarningIcon className="h-12 w-12 mx-auto mb-4 opacity-20" />
                  <p>No alerts to display</p>
                </div>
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
                      <TableHead className="text-center">Overall</TableHead>
                      <TableHead className="text-center">Attendance</TableHead>
                      <TableHead className="text-center">Grades</TableHead>
                      <TableHead className="text-center">Assignments</TableHead>
                      <TableHead>Last Updated</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {riskScores
                      .filter((s) => ["critical", "high"].includes(s.overall_risk))
                      .map((score) => (
                        <TableRow key={score.id}>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <PersonIcon className="h-4 w-4 text-muted-foreground" />
                              <span className="font-medium">
                                {score.students?.first_name} {score.students?.last_name}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell>{score.students?.class?.name || "-"}</TableCell>
                          <TableCell className="text-center">
                            <Badge className={riskBadgeColors[score.overall_risk]}>
                              {score.overall_risk}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-center">
                            <div className="flex items-center justify-center gap-1">
                              {score.attendance_risk > 60 ? (
                                <TrendingDownIcon className="h-4 w-4 text-red-500" />
                              ) : (
                                <TrendingUpIcon className="h-4 w-4 text-green-500" />
                              )}
                              <span>{score.attendance_risk}%</span>
                            </div>
                          </TableCell>
                          <TableCell className="text-center">{score.grade_risk}%</TableCell>
                          <TableCell className="text-center">{score.assignment_risk}%</TableCell>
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
                <div className="text-center py-12 text-muted-foreground">
                  <PersonIcon className="h-12 w-12 mx-auto mb-4 opacity-20" />
                  <p>No high-risk students found</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
