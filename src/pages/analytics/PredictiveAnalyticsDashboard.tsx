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
import Box from "@mui/material/Box";

interface RiskScore { id: string; student_id: string; overall_risk: number; risk_level?: string; attendance_risk?: number; grade_risk?: number; student?: { first_name: string; last_name: string; class?: { name: string } } }
interface RiskAlert { id: string; title: string; severity?: string; status?: string; alert_type?: string; student?: { first_name: string; last_name: string } }

export default function PredictiveAnalyticsDashboard() {
  const { t } = useTranslation('pages');
  const { data: riskScores, isLoading: riskScoresLoading, error: riskScoresError } = useStudentRiskScores();
  const { data: alerts, isLoading: alertsLoading, error: alertsError } = useRiskAlerts();

  const isLoading = scoresLoading || alertsLoading;

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Predictive Analytics" description="View risk scores, alerts, and student analytics" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Students</CardTitle>
            <PersonIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedScores.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Critical Risk</CardTitle>
            <WarningIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{critical.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>High Risk</CardTitle>
            <TrendingDownIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{high.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active Alerts</CardTitle>
            <NotificationsActiveIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{activeAlerts.length}</Box></CardContent>
        </Card>
      </Box>

      <Tabs defaultValue="scores" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList><TabsTrigger value="scores">Risk Scores</TabsTrigger><TabsTrigger value="alerts">Alerts</TabsTrigger></TabsList>

        <TabsContent value="scores">
          <Card>
            <CardHeader><CardTitle>Student Risk Scores</CardTitle><CardDescription>{typedScores.length} students</CardDescription></CardHeader>
            <CardContent>
              {typedScores.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Student</TableHead><TableHead>Class</TableHead><TableHead sx={{ textAlign: 'center' }}>Overall</TableHead><TableHead sx={{ textAlign: 'center' }}>Attendance</TableHead><TableHead sx={{ textAlign: 'center' }}>Grade</TableHead><TableHead sx={{ textAlign: 'center' }}>Level</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedScores.slice(0, 15).map((s) => (
                      <TableRow key={s.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{s.student ? `${s.student.first_name} ${s.student.last_name}` : s.student_id}</TableCell>
                        <TableCell>{s.student?.class?.name || "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center', fontWeight: 700 }}>{s.overall_risk?.toFixed(0)}%</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>{s.attendance_risk?.toFixed(0) || 0}%</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>{s.grade_risk?.toFixed(0) || 0}%</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge className={riskColors[s.risk_level || ""] || ""}>{s.risk_level || "low"}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>No risk scores</Box>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="alerts">
          <Card>
            <CardHeader><CardTitle>Risk Alerts</CardTitle><CardDescription>{typedAlerts.length} alerts</CardDescription></CardHeader>
            <CardContent>
              {typedAlerts.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Title</TableHead><TableHead>Student</TableHead><TableHead>Type</TableHead><TableHead sx={{ textAlign: 'center' }}>Severity</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedAlerts.slice(0, 15).map((a) => (
                      <TableRow key={a.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{a.title}</TableCell>
                        <TableCell>{a.student ? `${a.student.first_name} ${a.student.last_name}` : "-"}</TableCell>
                        <TableCell>{a.alert_type || "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge className={alertColors[a.severity || ""] || ""}>{a.severity || "low"}</Badge></TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge className={a.status === "active" ? "bg-red-100 text-red-800" : "bg-gray-100 text-gray-800"}>{a.status || "active"}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>No alerts</Box>)}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
