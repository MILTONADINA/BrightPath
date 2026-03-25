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
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface Incident { id: string; student_id: string; incident_date: string; category?: string; severity?: string; status?: string; description?: string; students?: { first_name: string; last_name: string } }
interface Hearing { id: string; hearing_date: string; status?: string; outcome?: string; }
interface Sanction { id: string; sanction_type?: string; status?: string; start_date?: string; end_date?: string; }

export default function DisciplinaryDashboard() {
  const { t } = useTranslation('pages');
  const { data: incidents, isLoading: incidentsLoading, error: incidentsError } = useIncidents();
  const { data: hearings, isLoading: hearingsLoading, error: hearingsError } = useHearings();
  const { data: sanctions, isLoading: sanctionsLoading, error: sanctionsError } = useSanctions();
  const { data: stats, error: statsError } = useDisciplinaryStats();

  const isLoading = incidentsLoading || hearingsLoading || sanctionsLoading;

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
  const typedIncidents = (incidents || []) as Incident[];
  const typedHearings = (hearings || []) as Hearing[];
  const typedSanctions = (sanctions || []) as Sanction[];

  const severityColors: Record<string, string> = { minor: "bg-yellow-100 text-yellow-800", moderate: "bg-orange-100 text-orange-800", major: "bg-red-100 text-red-800", severe: "bg-red-200 text-red-900" };
  const statusColors: Record<string, string> = { open: "bg-blue-100 text-blue-800", under_review: "bg-yellow-100 text-yellow-800", resolved: "bg-green-100 text-green-800", dismissed: "bg-gray-100 text-gray-800", active: "bg-red-100 text-red-800", completed: "bg-green-100 text-green-800" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Disciplinary Dashboard" description="View and manage disciplinary incidents, hearings, and sanctions" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Incidents</CardTitle>
            <ReportProblemIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.totalIncidents || typedIncidents.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active Sanctions</CardTitle>
            <WarningIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{stats?.activeSanctions || typedSanctions.filter(s => s.status === "active").length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pending Hearings</CardTitle>
            <GavelIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{stats?.pendingHearings || typedHearings.filter(h => h.status === "scheduled").length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Sanctions</CardTitle>
            <TimelineIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>{typedSanctions.length}</Box></CardContent>
        </Card>
      </Box>

      <Tabs defaultValue="incidents" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList><TabsTrigger value="incidents">Incidents</TabsTrigger><TabsTrigger value="hearings">Hearings</TabsTrigger><TabsTrigger value="sanctions">Sanctions</TabsTrigger></TabsList>

        <TabsContent value="incidents">
          <Card>
            <CardHeader><CardTitle>Incidents</CardTitle><CardDescription>{typedIncidents.length} incidents</CardDescription></CardHeader>
            <CardContent>
              {typedIncidents.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Student</TableHead><TableHead>Category</TableHead><TableHead>Severity</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedIncidents.slice(0, 15).map((i) => (
                      <TableRow key={i.id}>
                        <TableCell>{format(new Date(i.incident_date), "MMM d, yyyy")}</TableCell>
                        <TableCell sx={{ fontWeight: 500 }}>{i.students ? `${i.students.first_name} ${i.students.last_name}` : "-"}</TableCell>
                        <TableCell>{i.category || "-"}</TableCell>
                        <TableCell><Badge className={severityColors[i.severity || ""] || ""}>{i.severity || "minor"}</Badge></TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge className={statusColors[i.status || ""] || ""}>{i.status || "open"}</Badge></TableCell>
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
            <CardHeader><CardTitle>Hearings</CardTitle><CardDescription>{typedHearings.length} hearings</CardDescription></CardHeader>
            <CardContent>
              {typedHearings.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Status</TableHead><TableHead>Outcome</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedHearings.slice(0, 15).map((h) => (
                      <TableRow key={h.id}>
                        <TableCell>{format(new Date(h.hearing_date), "MMM d, yyyy h:mm a")}</TableCell>
                        <TableCell><Badge className={statusColors[h.status || ""] || ""}>{h.status || "scheduled"}</Badge></TableCell>
                        <TableCell>{h.outcome || "-"}</TableCell>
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
            <CardHeader><CardTitle>Sanctions</CardTitle><CardDescription>{typedSanctions.length} sanctions</CardDescription></CardHeader>
            <CardContent>
              {typedSanctions.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Type</TableHead><TableHead>Start</TableHead><TableHead>End</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedSanctions.slice(0, 15).map((s) => (
                      <TableRow key={s.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{s.sanction_type || "-"}</TableCell>
                        <TableCell>{s.start_date ? format(new Date(s.start_date), "MMM d, yyyy") : "-"}</TableCell>
                        <TableCell>{s.end_date ? format(new Date(s.end_date), "MMM d, yyyy") : "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge className={statusColors[s.status || ""] || ""}>{s.status || "active"}</Badge></TableCell>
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
