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

import Box from "@mui/material/Box";
import { formatDbDate } from "@/lib/db-calendar-date";

interface ExamPeriod { id: string; name: string; semester_id?: string; start_date?: string; end_date?: string; status?: string }
interface ExamVenue { id: string; venue_name: string; location?: string; capacity?: number; is_active?: boolean }

export default function TertiaryExamsDashboard() {
  const { data: periods, isLoading: periodsLoading, error: periodsError, refetch: refetchPeriods } = useExamPeriods();
  const { data: venues, isLoading: venuesLoading, error: venuesError, refetch: refetchVenues } = useExamVenues();

  const isLoading = periodsLoading || venuesLoading;

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }


  // Error state
  const readError = periodsError || venuesError;
  // INV-TRUTH-001: failed period/venue reads are not zero KPIs or empty tables.
  if (readError) {
    return (
      <ErrorState
        error={readError}
        title="Failed to load"
        message="Please try again or contact support."
        retry={() => void Promise.all([refetchPeriods(), refetchVenues()])}
      />
    );
  }
  const typedPeriods = (periods || []) as ExamPeriod[];
  const typedVenues = (venues || []) as ExamVenue[];
  const activePeriods = typedPeriods.filter(p => p.status === "active");
  const activeVenues = typedVenues.filter(v => v.is_active);
  const totalCapacity = typedVenues.reduce((s, v) => s + (v.capacity || 0), 0);

  const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { active: "success", scheduled: "secondary", completed: "outline", draft: "warning" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Tertiary Exams" description="Manage exam periods and venues" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Exam Periods</CardTitle>
            <EventIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedPeriods.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active</CardTitle>
            <AssignmentIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{activePeriods.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Venues</CardTitle>
            <RoomIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{activeVenues.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Capacity</CardTitle>
            <PeopleIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{totalCapacity.toLocaleString()}</Box></CardContent>
        </Card>
      </Box>

      <Tabs defaultValue="periods" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList><TabsTrigger value="periods">Exam Periods</TabsTrigger><TabsTrigger value="venues">Venues</TabsTrigger></TabsList>

        <TabsContent value="periods">
          <Card>
            <CardHeader><CardTitle>Exam Periods</CardTitle><CardDescription>{typedPeriods.length} periods</CardDescription></CardHeader>
            <CardContent>
              {typedPeriods.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Start Date</TableHead><TableHead>End Date</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedPeriods.slice(0, 15).map((p) => (
                      <TableRow key={p.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{p.name}</TableCell>
                        <TableCell>{p.start_date ? formatDbDate(p.start_date, "MMM d, yyyy") : "-"}</TableCell>
                        <TableCell>{p.end_date ? formatDbDate(p.end_date, "MMM d, yyyy") : "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge variant={statusColors[p.status || "draft"] || "outline"}>{p.status || "draft"}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><EventIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No exam periods</p></Box>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="venues">
          <Card>
            <CardHeader><CardTitle>Venues</CardTitle><CardDescription>{typedVenues.length} venues</CardDescription></CardHeader>
            <CardContent>
              {typedVenues.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Location</TableHead><TableHead sx={{ textAlign: 'center' }}>Capacity</TableHead><TableHead sx={{ textAlign: 'center' }}>Active</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedVenues.slice(0, 15).map((v) => (
                      <TableRow key={v.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{v.venue_name}</TableCell>
                        <TableCell>{v.location || "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>{v.capacity || 0}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge variant={v.is_active ? "success" : "outline"}>{v.is_active ? "Yes" : "No"}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><RoomIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No venues</p></Box>)}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
