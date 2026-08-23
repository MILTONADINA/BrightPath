/**
 * Counseling Dashboard
 * View and manage counseling sessions and welfare records
 */

import PsychologyIcon from "@mui/icons-material/Psychology";
import { ErrorState } from "@/components/shared/ErrorState";
import EventIcon from "@mui/icons-material/Event";
import FavoriteIcon from "@mui/icons-material/Favorite";
import AssignmentIcon from "@mui/icons-material/Assignment";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCounselingSessions, useWelfareRecords } from "@/hooks/useCounseling";
import { format } from "date-fns";
import { formatDbDate } from "@/lib/db-calendar-date";

import Box from "@mui/material/Box";

interface CounselingSession { id: string; student_id: string; date: string; session_date: string; type: string; status: string; notes?: string; student?: { first_name: string; last_name: string } }
interface WelfareRecord { id: string; student_id: string; category: string; severity: string; status: string; description: string; reported_at: string; student?: { first_name: string; last_name: string } }

export default function CounselingDashboard() {
  const { data: sessions, isLoading: sessionsLoading, error: sessionsError, refetch: refetchSessions } = useCounselingSessions();
  const { data: welfareRecords, isLoading: welfareLoading, error: welfareError, refetch: refetchWelfare } = useWelfareRecords();

  const isLoading = sessionsLoading || welfareLoading;

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }


  // INV-TRUTH-001: failed session or welfare reads must not become zero cards
  // or genuine-looking empty counseling tables.
  const readError = sessionsError ?? welfareError;
  if (readError) {
    return (
      <ErrorState
        error={readError}
        title="Failed to load"
        message="Please try again or contact support."
        retry={() => { void Promise.all([refetchSessions(), refetchWelfare()]); }}
      />
    );
  }
  const typedSessions = (sessions || []) as CounselingSession[];
  const typedWelfare = (welfareRecords || []) as WelfareRecord[];
  const scheduled = typedSessions.filter(s => s.status === "scheduled");
  const critical = typedWelfare.filter(w => w.severity === "critical" || w.severity === "high");

  type BadgeVariant = "default" | "secondary" | "destructive" | "outline" | "success" | "warning";
  const sessionStatusVariants: Record<string, BadgeVariant> = { scheduled: "default", completed: "success", cancelled: "secondary", no_show: "destructive" };
  const severityVariants: Record<string, BadgeVariant> = { low: "success", medium: "warning", high: "warning", critical: "destructive" };
  const typeVariants: Record<string, BadgeVariant> = { academic: "default", behavioral: "secondary", career: "outline", personal: "outline" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Counseling Dashboard" description="View and manage counseling sessions and welfare records" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Sessions</CardTitle>
            <PsychologyIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedSessions.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Scheduled</CardTitle>
            <EventIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'success.main' }}>{scheduled.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Welfare Cases</CardTitle>
            <FavoriteIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'secondary.main' }}>{typedWelfare.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Critical/High</CardTitle>
            <AssignmentIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'error.main' }}>{critical.length}</Box></CardContent>
        </Card>
      </Box>

      <Tabs defaultValue="sessions" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList><TabsTrigger value="sessions">Sessions</TabsTrigger><TabsTrigger value="welfare">Welfare</TabsTrigger></TabsList>

        <TabsContent value="sessions">
          <Card>
            <CardHeader><CardTitle>Counseling Sessions</CardTitle><CardDescription>{typedSessions.length} sessions</CardDescription></CardHeader>
            <CardContent>
              {typedSessions.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Student</TableHead><TableHead>Type</TableHead><TableHead>Notes</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedSessions.slice(0, 15).map((s) => (
                      <TableRow key={s.id}>
                        <TableCell>{formatDbDate(s.session_date, "MMM d, yyyy")}</TableCell>
                        <TableCell sx={{ fontWeight: 500 }}>{s.student ? `${s.student.first_name} ${s.student.last_name}` : s.student_id}</TableCell>
                        <TableCell><Badge variant={typeVariants[s.type] || "outline"}>{s.type}</Badge></TableCell>
                        <TableCell>{s.notes?.slice(0, 30) || "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge variant={sessionStatusVariants[s.status] || "outline"}>{s.status}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>No sessions</Box>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="welfare">
          <Card>
            <CardHeader><CardTitle>Welfare Records</CardTitle><CardDescription>{typedWelfare.length} records</CardDescription></CardHeader>
            <CardContent>
              {typedWelfare.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Student</TableHead><TableHead>Category</TableHead><TableHead>Severity</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedWelfare.slice(0, 15).map((w) => (
                      <TableRow key={w.id}>
                        <TableCell>{format(new Date(w.reported_at), "MMM d, yyyy")}</TableCell>
                        <TableCell sx={{ fontWeight: 500 }}>{w.student ? `${w.student.first_name} ${w.student.last_name}` : w.student_id}</TableCell>
                        <TableCell>{w.category}</TableCell>
                        <TableCell><Badge variant={severityVariants[w.severity] || "outline"}>{w.severity}</Badge></TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge variant={sessionStatusVariants[w.status] || "outline"}>{w.status}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>No welfare records</Box>)}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
