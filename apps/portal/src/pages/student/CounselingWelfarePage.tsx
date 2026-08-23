/**
 * Counseling & Welfare
 * Manage counseling sessions and student welfare concerns
 */

import PsychologyIcon from "@mui/icons-material/Psychology";

import FavoriteIcon from "@mui/icons-material/Favorite";
import WarningIcon from "@mui/icons-material/Warning";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCounselingSessions, useWelfareRecords } from "@/hooks/useCounseling";
import { format } from "date-fns";
import { formatDbDate } from "@/lib/db-calendar-date";

import Box from "@mui/material/Box";

interface CounselingSession { id: string; student_id: string; date: string; session_date: string; type: string; status: string; notes?: string; student?: { first_name: string; last_name: string }; }
interface WelfareRecord { id: string; student_id: string; category: string; severity: string; status: string; description: string; reported_at: string; student?: { first_name: string; last_name: string }; }

export default function CounselingWelfarePage() {
  const {
    data: sessions, isLoading: sessionsLoading, error: sessionsError, refetch: refetchSessions,
  } = useCounselingSessions();
  const {
    data: welfare, isLoading: welfareLoading, error: welfareError, refetch: refetchWelfare,
  } = useWelfareRecords();

  if (sessionsLoading || welfareLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }

  const readError = sessionsError || welfareError;
  // INV-TRUTH-001: failed counseling/welfare reads are not zero sessions,
  // zero open concerns, or genuinely empty record tables.
  if (readError) return <ErrorState error={readError} title="Failed to load counseling and welfare"
    retry={() => void Promise.all([refetchSessions(), refetchWelfare()])} />;

  const typedSessions = (sessions || []) as CounselingSession[];
  const typedWelfare = (welfare || []) as WelfareRecord[];

  const sessionStatusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { scheduled: "secondary", completed: "success", cancelled: "outline", no_show: "destructive" };
  const sevColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { low: "success", medium: "warning", high: "warning", critical: "destructive" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Counseling & Welfare" description="Manage counseling sessions and student welfare" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Sessions</CardTitle>
            <PsychologyIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedSessions.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Scheduled</CardTitle>
            <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{typedSessions.filter(s => s.status === "scheduled").length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Open Concerns</CardTitle>
            <WarningIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{typedWelfare.filter(w => w.status === "open").length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Critical</CardTitle>
            <FavoriteIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{typedWelfare.filter(w => w.severity === "critical").length}</Box></CardContent>
        </Card>
      </Box>

      <Tabs defaultValue="sessions" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList><TabsTrigger value="sessions">Counseling Sessions</TabsTrigger><TabsTrigger value="welfare">Welfare Records</TabsTrigger></TabsList>

        <TabsContent value="sessions">
          <Card>
            <CardHeader><CardTitle>Counseling Sessions</CardTitle><CardDescription>{typedSessions.length} sessions</CardDescription></CardHeader>
            <CardContent>
              {typedSessions.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Student</TableHead><TableHead>Type</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead><TableHead>Notes</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedSessions.slice(0, 30).map((session) => (
                      <TableRow key={session.id}>
                        <TableCell>{formatDbDate(session.session_date, "MMM d, yyyy")}</TableCell>
                        <TableCell sx={{ fontWeight: 500 }}>{session.student ? `${session.student.first_name} ${session.student.last_name}` : "-"}</TableCell>
                        <TableCell><Badge variant="outline">{session.type}</Badge></TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge variant={sessionStatusColors[session.status] || "outline"}>{session.status}</Badge></TableCell>
                        <TableCell sx={{ fontSize: '0.875rem', color: 'text.secondary', maxWidth: 'xs', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{session.notes || "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><PsychologyIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No counseling sessions</p></Box>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="welfare">
          <Card>
            <CardHeader><CardTitle>Welfare Records</CardTitle><CardDescription>{typedWelfare.length} records</CardDescription></CardHeader>
            <CardContent>
              {typedWelfare.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Reported</TableHead><TableHead>Student</TableHead><TableHead>Category</TableHead><TableHead sx={{ textAlign: 'center' }}>Severity</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedWelfare.slice(0, 30).map((record) => (
                      <TableRow key={record.id}>
                        <TableCell>{format(new Date(record.reported_at), "MMM d, yyyy")}</TableCell>
                        <TableCell sx={{ fontWeight: 500 }}>{record.student ? `${record.student.first_name} ${record.student.last_name}` : "-"}</TableCell>
                        <TableCell><Badge variant="outline">{record.category}</Badge></TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge variant={sevColors[record.severity] || "outline"}>{record.severity}</Badge></TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge variant="outline">{record.status}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><FavoriteIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No welfare records</p></Box>)}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
