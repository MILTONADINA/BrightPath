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
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface Incident { id: string; incident_date: string; category?: string; severity?: string; status?: string; description?: string; students?: { first_name: string; last_name: string } | null; }
interface Hearing { id: string; hearing_date: string; status?: string; outcome?: string; }
interface Sanction { id: string; sanction_type?: string; status?: string; start_date?: string; end_date?: string; }

export default function DisciplinaryManager() {
  const { t } = useTranslation('pages');
  const { data: incidents, isLoading: incidentsLoading, error: incidentsError } = useIncidents();
  const { data: hearings, isLoading: hearingsLoading, error: hearingsError } = useHearings();
  const { data: sanctions, isLoading: sanctionsLoading, error: sanctionsError } = useSanctions();
  const { data: stats, error: statsError } = useDisciplinaryStats();

  const isLoading = incidentsLoading || hearingsLoading || sanctionsLoading;

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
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

  const severityColors: Record<string, string> = { low: "bg-green-100 text-green-800", medium: "bg-yellow-100 text-yellow-800", high: "bg-orange-100 text-orange-800", critical: "bg-red-100 text-red-800" };
  const statusColors: Record<string, string> = { open: "bg-blue-100 text-blue-800", resolved: "bg-green-100 text-green-800", pending: "bg-yellow-100 text-yellow-800", closed: "bg-gray-100 text-gray-800", active: "bg-red-100 text-red-800", completed: "bg-green-100 text-green-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Disciplinary Manager" description="Manage incidents, hearings and sanctions" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Incidents</CardTitle>
            <ReportProblemIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedStats.totalIncidents || typedIncidents.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Hearings</CardTitle>
            <GavelIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{typedStats.pendingHearings || typedHearings.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Sanctions</CardTitle>
            <BlockIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-red-600">{typedStats.activeSanctions || typedSanctions.filter(s => s.status === "active").length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Hearings</CardTitle>
            <EventIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{typedHearings.length}</div></CardContent>
        </Card>
      </div>

      <Tabs defaultValue="incidents" className="space-y-4">
        <TabsList><TabsTrigger value="incidents">Incidents</TabsTrigger><TabsTrigger value="hearings">Hearings</TabsTrigger><TabsTrigger value="sanctions">Sanctions</TabsTrigger></TabsList>

        <TabsContent value="incidents">
          <Card>
            <CardHeader><CardTitle>Incidents</CardTitle><CardDescription>{typedIncidents.length} incidents</CardDescription></CardHeader>
            <CardContent>
              {typedIncidents.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Student</TableHead><TableHead>Category</TableHead><TableHead className="text-center">Severity</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedIncidents.slice(0, 20).map((inc) => (
                      <TableRow key={inc.id}>
                        <TableCell>{format(new Date(inc.incident_date), "MMM d, yyyy")}</TableCell>
                        <TableCell className="font-medium">{inc.students ? `${inc.students.first_name} ${inc.students.last_name}` : "-"}</TableCell>
                        <TableCell>{inc.category || "-"}</TableCell>
                        <TableCell className="text-center"><Badge className={severityColors[inc.severity || ""] || ""}>{inc.severity || "N/A"}</Badge></TableCell>
                        <TableCell className="text-center"><Badge className={statusColors[inc.status || ""] || ""}>{inc.status || "open"}</Badge></TableCell>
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
                  <TableHeader><TableRow><TableHead>Date</TableHead><TableHead className="text-center">Status</TableHead><TableHead>Outcome</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedHearings.slice(0, 20).map((hearing) => (
                      <TableRow key={hearing.id}>
                        <TableCell>{format(new Date(hearing.hearing_date), "MMM d, yyyy HH:mm")}</TableCell>
                        <TableCell className="text-center"><Badge className={statusColors[hearing.status || ""] || ""}>{hearing.status || "pending"}</Badge></TableCell>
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
                  <TableHeader><TableRow><TableHead>Type</TableHead><TableHead>Start</TableHead><TableHead>End</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedSanctions.slice(0, 20).map((sanc) => (
                      <TableRow key={sanc.id}>
                        <TableCell className="font-medium">{sanc.sanction_type || "-"}</TableCell>
                        <TableCell>{sanc.start_date ? format(new Date(sanc.start_date), "MMM d, yyyy") : "-"}</TableCell>
                        <TableCell>{sanc.end_date ? format(new Date(sanc.end_date), "MMM d, yyyy") : "-"}</TableCell>
                        <TableCell className="text-center"><Badge className={statusColors[sanc.status || ""] || ""}>{sanc.status || "active"}</Badge></TableCell>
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
    </div>
  );
}
