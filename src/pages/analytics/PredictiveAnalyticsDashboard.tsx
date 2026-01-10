/**
 * Predictive Analytics Dashboard
 * View risk scores, alerts, and student analytics
 */

import WarningIcon from "@mui/icons-material/Warning";
import { ErrorState } from "@/components/shared/ErrorState";
import PersonIcon from "@mui/icons-material/Person";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import NotificationsActiveIcon from "@mui/icons-material/NotificationsActive";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useStudentRiskScores, useRiskAlerts } from "@/hooks/usePredictiveAnalytics";
import { useTranslation } from "react-i18next";

interface RiskScore { id: string; student_id: string; overall_risk: number; risk_level?: string; attendance_risk?: number; grade_risk?: number; student?: { first_name: string; last_name: string; class?: { name: string } } }
interface RiskAlert { id: string; title: string; severity?: string; status?: string; alert_type?: string; student?: { first_name: string; last_name: string } }

export default function PredictiveAnalyticsDashboard() {
  const { t } = useTranslation('pages');
  const { data: riskScores, isLoading: riskScoresLoading, error: riskScoresError } = useStudentRiskScores();
  const { data: alerts, isLoading: alertsLoading, error: alertsError } = useRiskAlerts();

  const isLoading = scoresLoading || alertsLoading;

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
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
  const typedScores = (riskScores || []) as RiskScore[];
  const typedAlerts = (alerts || []) as RiskAlert[];
  const critical = typedScores.filter(s => s.risk_level === "critical");
  const high = typedScores.filter(s => s.risk_level === "high");
  const activeAlerts = typedAlerts.filter(a => a.status === "active");

  const riskColors: Record<string, string> = { critical: "bg-red-100 text-red-800", high: "bg-orange-100 text-orange-800", moderate: "bg-yellow-100 text-yellow-800", low: "bg-green-100 text-green-800" };
  const alertColors: Record<string, string> = { critical: "bg-red-100 text-red-800", high: "bg-orange-100 text-orange-800", medium: "bg-yellow-100 text-yellow-800", low: "bg-blue-100 text-blue-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Predictive Analytics" description="View risk scores, alerts, and student analytics" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Students</CardTitle>
            <PersonIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedScores.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Critical Risk</CardTitle>
            <WarningIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-red-600">{critical.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">High Risk</CardTitle>
            <TrendingDownIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{high.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Alerts</CardTitle>
            <NotificationsActiveIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{activeAlerts.length}</div></CardContent>
        </Card>
      </div>

      <Tabs defaultValue="scores" className="space-y-4">
        <TabsList><TabsTrigger value="scores">Risk Scores</TabsTrigger><TabsTrigger value="alerts">Alerts</TabsTrigger></TabsList>

        <TabsContent value="scores">
          <Card>
            <CardHeader><CardTitle>Student Risk Scores</CardTitle><CardDescription>{typedScores.length} students</CardDescription></CardHeader>
            <CardContent>
              {typedScores.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Student</TableHead><TableHead>Class</TableHead><TableHead className="text-center">Overall</TableHead><TableHead className="text-center">Attendance</TableHead><TableHead className="text-center">Grade</TableHead><TableHead className="text-center">Level</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedScores.slice(0, 15).map((s) => (
                      <TableRow key={s.id}>
                        <TableCell className="font-medium">{s.student ? `${s.student.first_name} ${s.student.last_name}` : s.student_id}</TableCell>
                        <TableCell>{s.student?.class?.name || "-"}</TableCell>
                        <TableCell className="text-center font-bold">{s.overall_risk?.toFixed(0)}%</TableCell>
                        <TableCell className="text-center">{s.attendance_risk?.toFixed(0) || 0}%</TableCell>
                        <TableCell className="text-center">{s.grade_risk?.toFixed(0) || 0}%</TableCell>
                        <TableCell className="text-center"><Badge className={riskColors[s.risk_level || ""] || ""}>{s.risk_level || "low"}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-8 text-muted-foreground">No risk scores</div>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="alerts">
          <Card>
            <CardHeader><CardTitle>Risk Alerts</CardTitle><CardDescription>{typedAlerts.length} alerts</CardDescription></CardHeader>
            <CardContent>
              {typedAlerts.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Title</TableHead><TableHead>Student</TableHead><TableHead>Type</TableHead><TableHead className="text-center">Severity</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedAlerts.slice(0, 15).map((a) => (
                      <TableRow key={a.id}>
                        <TableCell className="font-medium">{a.title}</TableCell>
                        <TableCell>{a.student ? `${a.student.first_name} ${a.student.last_name}` : "-"}</TableCell>
                        <TableCell>{a.alert_type || "-"}</TableCell>
                        <TableCell className="text-center"><Badge className={alertColors[a.severity || ""] || ""}>{a.severity || "low"}</Badge></TableCell>
                        <TableCell className="text-center"><Badge className={a.status === "active" ? "bg-red-100 text-red-800" : "bg-gray-100 text-gray-800"}>{a.status || "active"}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-8 text-muted-foreground">No alerts</div>)}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
