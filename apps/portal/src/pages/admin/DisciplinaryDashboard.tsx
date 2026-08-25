/**
 * Disciplinary Dashboard
 * View and manage disciplinary incidents, hearings, and sanctions
 */

import WarningIcon from "@mui/icons-material/Warning";
import { ErrorState } from "@/components/shared/ErrorState";
import GavelIcon from "@mui/icons-material/Gavel";
import ReportProblemIcon from "@mui/icons-material/ReportProblem";
import TimelineIcon from "@mui/icons-material/Timeline";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useIncidents, useHearings, useSanctions, useDisciplinaryStats } from "@/hooks/useDisciplinary";
import { formatWallClockTime } from "@/lib/format-wall-clock-time";

import Box from "@mui/material/Box";
import { formatDbDate } from "@/lib/db-calendar-date";

interface Incident { id: string; student_id: string; incident_date: string; category?: string; incident_type?: string; severity?: string; status?: string; description?: string; students?: { first_name: string; last_name: string } }
// Backend `disciplinary_hearings` exposes `decision`/`decision_rationale`, not `status`/`outcome`.
interface Hearing { id: string; hearing_date: string; hearing_time?: string; decision?: string; decision_rationale?: string; }
interface Sanction { id: string; sanction_type?: string; status?: string; start_date?: string; end_date?: string; }

export default function DisciplinaryDashboard() {
  const { data: incidents, isLoading: incidentsLoading, error: incidentsError, refetch: refetchIncidents } = useIncidents();
  const { data: hearings, isLoading: hearingsLoading, error: hearingsError, refetch: refetchHearings } = useHearings();
  const { data: sanctions, isLoading: sanctionsLoading, error: sanctionsError, refetch: refetchSanctions } = useSanctions();
  const { data: stats, isLoading: statsLoading, error: statsError, refetch: refetchStats } = useDisciplinaryStats();

  const isLoading = incidentsLoading || hearingsLoading || sanctionsLoading || statsLoading;

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }


  // INV-TRUTH-001: no failed incident, hearing, sanction, or KPI read may be
  // rendered as a zero card or a genuine empty disciplinary register.
  const readError = incidentsError ?? hearingsError ?? sanctionsError ?? statsError;
  if (readError) {
    return (
      <ErrorState
        error={readError}
        title="Failed to load"
        message="Please try again or contact support."
        retry={() => { void Promise.all([refetchIncidents(), refetchHearings(), refetchSanctions(), refetchStats()]); }}
      />
    );
  }
  const typedIncidents = (incidents || []) as Incident[];
  const typedHearings = (hearings || []) as Hearing[];
  const typedSanctions = (sanctions || []) as Sanction[];

  const severityColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { minor: "warning", moderate: "warning", major: "destructive", severe: "destructive" };
  const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { open: "secondary", under_review: "warning", resolved: "success", dismissed: "outline", active: "destructive", completed: "success" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Disciplinary Dashboard" description="View and manage disciplinary incidents, hearings, and sanctions" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Incidents</CardTitle>
            <ReportProblemIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.totalIncidents ?? typedIncidents.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active Sanctions</CardTitle>
            <WarningIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{stats?.activeSanctions ?? typedSanctions.filter(s => s.status === "active").length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pending Hearings</CardTitle>
            <GavelIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{stats?.pendingHearings ?? typedHearings.filter(h => h.decision === "pending").length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Sanctions</CardTitle>
            <TimelineIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>{stats?.totalSanctions ?? typedSanctions.length}</Box></CardContent>
        </Card>
      </Box>

      <Tabs defaultValue="incidents" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList><TabsTrigger value="incidents">Incidents</TabsTrigger><TabsTrigger value="hearings">Hearings</TabsTrigger><TabsTrigger value="sanctions">Sanctions</TabsTrigger></TabsList>

        <TabsContent value="incidents">
          <Card>
            <CardHeader><CardTitle>Recent incidents preview</CardTitle><CardDescription>Showing {Math.min(typedIncidents.length, 15)} of {typedIncidents.length}; use Disciplinary Management for the full register</CardDescription></CardHeader>
            <CardContent>
              {typedIncidents.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Student</TableHead><TableHead>Category</TableHead><TableHead>Severity</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedIncidents.slice(0, 15).map((i) => (
                      <TableRow key={i.id}>
                        <TableCell>{formatDbDate(i.incident_date, "MMM d, yyyy")}</TableCell>
                        <TableCell sx={{ fontWeight: 500 }}>{i.students ? `${i.students.first_name} ${i.students.last_name}` : "-"}</TableCell>
                        <TableCell>{i.category || i.incident_type || "-"}</TableCell>
                        <TableCell><Badge variant={severityColors[i.severity || ""] || "outline"}>{i.severity || "minor"}</Badge></TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge variant={statusColors[i.status || ""] || "outline"}>{i.status || "open"}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 4, color: 'green.600' }}>✓ No incidents</Box>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="hearings">
          <Card>
            <CardHeader><CardTitle>Hearings preview</CardTitle><CardDescription>Showing {Math.min(typedHearings.length, 15)} of {typedHearings.length}; use Disciplinary Management for the full register</CardDescription></CardHeader>
            <CardContent>
              {typedHearings.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Status</TableHead><TableHead>Outcome</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedHearings.slice(0, 15).map((h) => (
                      <TableRow key={h.id}>
                        <TableCell>{formatDbDate(h.hearing_date, "MMM d, yyyy")} {formatWallClockTime(h.hearing_time)}</TableCell>
                        <TableCell><Badge variant={statusColors[h.decision || ""] || "outline"}>{!h.decision || h.decision === "pending" ? "scheduled" : h.decision}</Badge></TableCell>
                        <TableCell>{h.decision_rationale || "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>No hearings</Box>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sanctions">
          <Card>
            <CardHeader><CardTitle>Sanctions preview</CardTitle><CardDescription>Showing {Math.min(typedSanctions.length, 15)} of {typedSanctions.length}; use Disciplinary Management for the full register</CardDescription></CardHeader>
            <CardContent>
              {typedSanctions.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Type</TableHead><TableHead>Start</TableHead><TableHead>End</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedSanctions.slice(0, 15).map((s) => (
                      <TableRow key={s.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{s.sanction_type || "-"}</TableCell>
                        <TableCell>{s.start_date ? formatDbDate(s.start_date, "MMM d, yyyy") : "-"}</TableCell>
                        <TableCell>{s.end_date ? formatDbDate(s.end_date, "MMM d, yyyy") : "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge variant={statusColors[s.status || ""] || "outline"}>{s.status || "active"}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>No sanctions</Box>)}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
