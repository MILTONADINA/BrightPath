/**
 * Disciplinary Manager
 * Manage incidents, hearings and sanctions
 */

import GavelIcon from "@mui/icons-material/Gavel";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import ReportProblemIcon from "@mui/icons-material/ReportProblem";
import EventIcon from "@mui/icons-material/Event";
import BlockIcon from "@mui/icons-material/Block";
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

interface Incident { id: string; incident_date: string; category?: string; severity?: string; status?: string; description?: string; students?: { first_name: string; last_name: string } | null; }
interface Hearing { id: string; hearing_date: string; hearing_time?: string; status?: string; outcome?: string; }
interface Sanction { id: string; sanction_type?: string; status?: string; start_date?: string; end_date?: string; }

export default function DisciplinaryManager() {
  const { data: incidents, isLoading: incidentsLoading, error: incidentsError } = useIncidents();
  const { data: hearings, isLoading: hearingsLoading, error: hearingsError } = useHearings();
  const { data: sanctions, isLoading: sanctionsLoading, error: sanctionsError } = useSanctions();
  const { data: stats, error: statsError } = useDisciplinaryStats();

  const isLoading = incidentsLoading || hearingsLoading || sanctionsLoading;

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }

  // Error state
  if (incidentsError || hearingsError || sanctionsError || statsError) {
    return (
      <ErrorState
        error={incidentsError || hearingsError || sanctionsError || statsError}
        title="Failed to load disciplinary records"
        message="Please try again or contact support."
      />
    );
  }
  const typedIncidents = (incidents || []) as Incident[];
  const typedHearings = (hearings || []) as Hearing[];
  const typedSanctions = (sanctions || []) as Sanction[];
  const typedStats = stats || { totalIncidents: 0, activeSanctions: 0, pendingHearings: 0 };

  const severityColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { low: "success", medium: "warning", high: "warning", critical: "destructive" };
  const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { open: "secondary", resolved: "success", pending: "warning", closed: "outline", active: "destructive", completed: "success" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Disciplinary Manager" description="Manage incidents, hearings and sanctions" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Incidents</CardTitle>
            <ReportProblemIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedStats.totalIncidents || typedIncidents.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pending Hearings</CardTitle>
            <GavelIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{typedStats.pendingHearings || typedHearings.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active Sanctions</CardTitle>
            <BlockIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{typedStats.activeSanctions || typedSanctions.filter(s => s.status === "active").length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Hearings</CardTitle>
            <EventIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{typedHearings.length}</Box></CardContent>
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
                  <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Student</TableHead><TableHead>Category</TableHead><TableHead sx={{ textAlign: 'center' }}>Severity</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedIncidents.slice(0, 20).map((inc) => (
                      <TableRow key={inc.id}>
                        <TableCell>{formatDbDate(inc.incident_date, "MMM d, yyyy")}</TableCell>
                        <TableCell sx={{ fontWeight: 500 }}>{inc.students ? `${inc.students.first_name} ${inc.students.last_name}` : "-"}</TableCell>
                        <TableCell>{inc.category || "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge variant={severityColors[inc.severity || ""] || "outline"}>{inc.severity || "N/A"}</Badge></TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge variant={statusColors[inc.status || ""] || "outline"}>{inc.status || "open"}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <EmptyState
                  icon={ReportProblemIcon}
                  title="No incidents"
                  description="No disciplinary incidents recorded."
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="hearings">
          <Card>
            <CardHeader><CardTitle>Hearings</CardTitle><CardDescription>{typedHearings.length} hearings</CardDescription></CardHeader>
            <CardContent>
              {typedHearings.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Date</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead><TableHead>Outcome</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedHearings.slice(0, 20).map((hearing) => (
                      <TableRow key={hearing.id}>
                        <TableCell>{formatDbDate(hearing.hearing_date, "MMM d, yyyy")} {formatWallClockTime(hearing.hearing_time)}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge variant={statusColors[hearing.status || ""] || "outline"}>{hearing.status || "pending"}</Badge></TableCell>
                        <TableCell>{hearing.outcome || "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <EmptyState
                  icon={GavelIcon}
                  title="No hearings"
                  description="No disciplinary hearings scheduled."
                />
              )}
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
                    {typedSanctions.slice(0, 20).map((sanc) => (
                      <TableRow key={sanc.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{sanc.sanction_type || "-"}</TableCell>
                        <TableCell>{sanc.start_date ? formatDbDate(sanc.start_date, "MMM d, yyyy") : "-"}</TableCell>
                        <TableCell>{sanc.end_date ? formatDbDate(sanc.end_date, "MMM d, yyyy") : "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge variant={statusColors[sanc.status || ""] || "outline"}>{sanc.status || "active"}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <EmptyState
                  icon={BlockIcon}
                  title="No sanctions"
                  description="No active sanctions."
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
