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
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface CounselingSession { id: string; student_id: string; date: string; type: string; status: string; notes?: string; student?: { first_name: string; last_name: string } }
interface WelfareRecord { id: string; student_id: string; category: string; severity: string; status: string; description: string; reported_at: string; student?: { first_name: string; last_name: string } }

export default function CounselingDashboard() {
  const { t } = useTranslation('pages');
  const { data: sessions, isLoading: sessionsLoading, error: sessionsError } = useCounselingSessions();
  const { data: welfareRecords, isLoading: welfareRecordsLoading, error: welfareRecordsError } = useWelfareRecords();

  const isLoading = sessionsLoading || welfareLoading;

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
  const typedSessions = (sessions || []) as CounselingSession[];
  const typedWelfare = (welfareRecords || []) as WelfareRecord[];
  const scheduled = typedSessions.filter(s => s.status === "scheduled");
  const critical = typedWelfare.filter(w => w.severity === "critical" || w.severity === "high");

  const sessionStatusColors: Record<string, string> = { scheduled: "bg-blue-100 text-blue-800", completed: "bg-green-100 text-green-800", cancelled: "bg-gray-100 text-gray-800", no_show: "bg-red-100 text-red-800" };
  const severityColors: Record<string, string> = { low: "bg-green-100 text-green-800", medium: "bg-yellow-100 text-yellow-800", high: "bg-orange-100 text-orange-800", critical: "bg-red-100 text-red-800" };
  const typeColors: Record<string, string> = { academic: "bg-blue-100 text-blue-800", behavioral: "bg-purple-100 text-purple-800", career: "bg-teal-100 text-teal-800", personal: "bg-pink-100 text-pink-800" };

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
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{scheduled.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Welfare Cases</CardTitle>
            <FavoriteIcon className="text-pink-500" sx={{ height: 16, width: 16 }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'pink.600' }}>{typedWelfare.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Critical/High</CardTitle>
            <AssignmentIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{critical.length}</Box></CardContent>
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
                        <TableCell>{format(new Date(s.date), "MMM d, yyyy")}</TableCell>
                        <TableCell sx={{ fontWeight: 500 }}>{s.student ? `${s.student.first_name} ${s.student.last_name}` : s.student_id}</TableCell>
                        <TableCell><Badge className={typeColors[s.type] || ""}>{s.type}</Badge></TableCell>
                        <TableCell>{s.notes?.slice(0, 30) || "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge className={sessionStatusColors[s.status] || ""}>{s.status}</Badge></TableCell>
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
                        <TableCell><Badge className={severityColors[w.severity] || ""}>{w.severity}</Badge></TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge className={sessionStatusColors[w.status] || ""}>{w.status}</Badge></TableCell>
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
