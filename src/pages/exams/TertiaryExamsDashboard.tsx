/**
 * Tertiary Exams Dashboard
 * Manage university/college exam periods, registrations, timetables, venues
 */

import AssignmentIcon from "@mui/icons-material/Assignment";
import { ErrorState } from "@/components/shared/ErrorState";
import EventIcon from "@mui/icons-material/Event";
import PeopleIcon from "@mui/icons-material/People";
import RoomIcon from "@mui/icons-material/Room";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useExamPeriods, useExamVenues } from "@/hooks/useTertiaryExams";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface ExamPeriod { id: string; name: string; semester_id?: string; start_date?: string; end_date?: string; status?: string }
interface ExamVenue { id: string; name: string; code?: string; capacity?: number; is_active?: boolean }

export default function TertiaryExamsDashboard() {
  const { t } = useTranslation('pages');
  const { data: periods, isLoading: periodsLoading, error: periodsError } = useExamPeriods();
  const { data: venues, isLoading: venuesLoading, error: venuesError } = useExamVenues();

  const isLoading = periodsLoading || venuesLoading;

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
  const typedPeriods = (periods || []) as ExamPeriod[];
  const typedVenues = (venues || []) as ExamVenue[];
  const activePeriods = typedPeriods.filter(p => p.status === "active");
  const activeVenues = typedVenues.filter(v => v.is_active);
  const totalCapacity = typedVenues.reduce((s, v) => s + (v.capacity || 0), 0);

  const statusColors: Record<string, string> = { active: "bg-green-100 text-green-800", scheduled: "bg-blue-100 text-blue-800", completed: "bg-gray-100 text-gray-800", draft: "bg-yellow-100 text-yellow-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Tertiary Exams" description="Manage exam periods and venues" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Exam Periods</CardTitle>
            <EventIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedPeriods.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active</CardTitle>
            <AssignmentIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{activePeriods.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Venues</CardTitle>
            <RoomIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{activeVenues.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Capacity</CardTitle>
            <PeopleIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{totalCapacity.toLocaleString()}</div></CardContent>
        </Card>
      </div>

      <Tabs defaultValue="periods" className="space-y-4">
        <TabsList><TabsTrigger value="periods">Exam Periods</TabsTrigger><TabsTrigger value="venues">Venues</TabsTrigger></TabsList>

        <TabsContent value="periods">
          <Card>
            <CardHeader><CardTitle>Exam Periods</CardTitle><CardDescription>{typedPeriods.length} periods</CardDescription></CardHeader>
            <CardContent>
              {typedPeriods.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Start Date</TableHead><TableHead>End Date</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedPeriods.slice(0, 15).map((p) => (
                      <TableRow key={p.id}>
                        <TableCell className="font-medium">{p.name}</TableCell>
                        <TableCell>{p.start_date ? format(new Date(p.start_date), "MMM d, yyyy") : "-"}</TableCell>
                        <TableCell>{p.end_date ? format(new Date(p.end_date), "MMM d, yyyy") : "-"}</TableCell>
                        <TableCell className="text-center"><Badge className={statusColors[p.status || "draft"] || ""}>{p.status || "draft"}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-12 text-muted-foreground"><EventIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No exam periods</p></div>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="venues">
          <Card>
            <CardHeader><CardTitle>Venues</CardTitle><CardDescription>{typedVenues.length} venues</CardDescription></CardHeader>
            <CardContent>
              {typedVenues.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Code</TableHead><TableHead className="text-center">Capacity</TableHead><TableHead className="text-center">Active</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedVenues.slice(0, 15).map((v) => (
                      <TableRow key={v.id}>
                        <TableCell className="font-medium">{v.name}</TableCell>
                        <TableCell>{v.code || "-"}</TableCell>
                        <TableCell className="text-center">{v.capacity || 0}</TableCell>
                        <TableCell className="text-center"><Badge className={v.is_active ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}>{v.is_active ? "Yes" : "No"}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-12 text-muted-foreground"><RoomIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No venues</p></div>)}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
