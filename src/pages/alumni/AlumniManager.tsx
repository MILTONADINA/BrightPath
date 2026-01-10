/**
 * Alumni Manager
 * View and manage alumni records and events
 */

import SchoolIcon from "@mui/icons-material/School";
import { ErrorState } from "@/components/shared/ErrorState";
import PeopleIcon from "@mui/icons-material/People";
import EventIcon from "@mui/icons-material/Event";
import WorkIcon from "@mui/icons-material/Work";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAlumni, useAlumniEvents, useAlumniStats } from "@/hooks/useAlumni";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface Alumni { id: string; full_name: string; email?: string; graduation_year: number; current_occupation?: string; current_employer?: string; status?: string; }
interface Event { id: string; title: string; event_date: string; event_type?: string; location?: string; }

export default function AlumniManager() {
  const { t } = useTranslation('pages');
  const { data: alumni, isLoading: alumniLoading, error: alumniError } = useAlumni();
  const { data: events, isLoading: eventsLoading, error: eventsError } = useAlumniEvents();
  const { data: stats, error: statsError } = useAlumniStats();

  const isLoading = alumniLoading || eventsLoading;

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
  const typedAlumni = (alumni || []) as Alumni[];
  const typedEvents = (events || []) as Event[];
  const typedStats = stats || { totalAlumni: 0, activeAlumni: 0, upcomingEvents: 0, totalContributionAmount: 0 };

  const statusColors: Record<string, string> = { active: "bg-green-100 text-green-800", inactive: "bg-gray-100 text-gray-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Alumni Manager" description="View and manage alumni records and events" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Alumni</CardTitle>
            <PeopleIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedStats.totalAlumni || typedAlumni.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active</CardTitle>
            <SchoolIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{typedStats.activeAlumni || typedAlumni.filter(a => a.status === "active").length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Events</CardTitle>
            <EventIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{typedStats.upcomingEvents || typedEvents.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Contributions</CardTitle>
            <WorkIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">${(typedStats.totalContributionAmount || 0).toLocaleString()}</div></CardContent>
        </Card>
      </div>

      <Tabs defaultValue="alumni" className="space-y-4">
        <TabsList><TabsTrigger value="alumni">Alumni</TabsTrigger><TabsTrigger value="events">Events</TabsTrigger></TabsList>

        <TabsContent value="alumni">
          <Card>
            <CardHeader><CardTitle>Alumni Directory</CardTitle><CardDescription>{typedAlumni.length} alumni</CardDescription></CardHeader>
            <CardContent>
              {typedAlumni.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Email</TableHead><TableHead>Graduation</TableHead><TableHead>Occupation</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedAlumni.slice(0, 30).map((alum) => (
                      <TableRow key={alum.id}>
                        <TableCell className="font-medium">{alum.full_name}</TableCell>
                        <TableCell>{alum.email || "-"}</TableCell>
                        <TableCell>{alum.graduation_year}</TableCell>
                        <TableCell>{alum.current_occupation || "-"}</TableCell>
                        <TableCell className="text-center"><Badge className={statusColors[alum.status || "active"] || ""}>{alum.status || "active"}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-12 text-muted-foreground"><PeopleIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No alumni</p></div>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="events">
          <Card>
            <CardHeader><CardTitle>Alumni Events</CardTitle><CardDescription>{typedEvents.length} events</CardDescription></CardHeader>
            <CardContent>
              {typedEvents.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Title</TableHead><TableHead>Type</TableHead><TableHead>Location</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedEvents.slice(0, 20).map((event) => (
                      <TableRow key={event.id}>
                        <TableCell>{format(new Date(event.event_date), "MMM d, yyyy")}</TableCell>
                        <TableCell className="font-medium">{event.title}</TableCell>
                        <TableCell><Badge variant="outline">{event.event_type || "General"}</Badge></TableCell>
                        <TableCell>{event.location || "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-8 text-muted-foreground">No events</div>)}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
