/**
 * Counseling Dashboard
 * View and manage counseling sessions and welfare records
 */

import PsychologyIcon from "@mui/icons-material/Psychology";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import EventIcon from "@mui/icons-material/Event";
import WarningIcon from "@mui/icons-material/Warning";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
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

interface CounselingSession { id: string; date: string; type?: string; status?: string; notes?: string; student?: { first_name?: string; last_name?: string } }
interface WelfareRecord { id: string; category?: string; severity?: string; status?: string; description?: string; reported_at: string; student?: { first_name?: string; last_name?: string } }

export default function CounselingDashboard() {
  const { t } = useTranslation('pages');
  const { data: sessions, isLoading: sessionsLoading, error: sessionsError } = useCounselingSessions();
  const { data: records, isLoading: recLoading, error: recError } = useWelfareRecords();

  const isLoading = sessLoading || recLoading;

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
  }


  // Error state
  if (error || recError) {
    return (
      <ErrorState
        error={error || recError}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const typedSessions = (sessions || []) as CounselingSession[];
  const typedRecords = (records || []) as WelfareRecord[];
  const scheduled = typedSessions.filter(s => s.status === "scheduled");
  const completed = typedSessions.filter(s => s.status === "completed");
  const openCases = typedRecords.filter(r => r.status === "open" || r.status === "monitoring");

  const sessionStatusColors: Record<string, string> = { scheduled: "bg-blue-100 text-blue-800", completed: "bg-green-100 text-green-800", cancelled: "bg-gray-100 text-gray-800", no_show: "bg-red-100 text-red-800" };
  const severityColors: Record<string, string> = { low: "bg-gray-100 text-gray-800", medium: "bg-yellow-100 text-yellow-800", high: "bg-orange-100 text-orange-800", critical: "bg-red-100 text-red-800" };
  const welfareStatusColors: Record<string, string> = { open: "bg-red-100 text-red-800", monitoring: "bg-yellow-100 text-yellow-800", resolved: "bg-green-100 text-green-800", referred: "bg-blue-100 text-blue-800" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Counseling" description="Manage counseling sessions and welfare" />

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
            <EventIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>{scheduled.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Completed</CardTitle>
            <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{completed.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Open Cases</CardTitle>
            <WarningIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{openCases.length}</Box></CardContent>
        </Card>
      </Box>

      <Tabs defaultValue="sessions" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList><TabsTrigger value="sessions">Sessions</TabsTrigger><TabsTrigger value="welfare">Welfare Records</TabsTrigger></TabsList>

        <TabsContent value="sessions">
          <Card>
            <CardHeader><CardTitle>Counseling Sessions</CardTitle><CardDescription>{typedSessions.length} sessions</CardDescription></CardHeader>
            <CardContent>
              {typedSessions.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Student</TableHead><TableHead>Type</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedSessions.slice(0, 15).map((s) => (
                      <TableRow key={s.id}>
                        <TableCell>{format(new Date(s.date), "MMM d, yyyy")}</TableCell>
                        <TableCell sx={{ fontWeight: 500 }}>{s.student?.first_name} {s.student?.last_name}</TableCell>
                        <TableCell sx={{ textTransform: 'capitalize' }}>{s.type || "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge className={sessionStatusColors[s.status || ""] || ""}>{s.status || "-"}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <EmptyState
                  icon={PsychologyIcon}
                  title="No sessions"
                  description="There are no counseling sessions scheduled."
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="welfare">
          <Card>
            <CardHeader><CardTitle>Welfare Records</CardTitle><CardDescription>{typedRecords.length} records</CardDescription></CardHeader>
            <CardContent>
              {typedRecords.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Student</TableHead><TableHead>Category</TableHead><TableHead sx={{ textAlign: 'center' }}>Severity</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedRecords.slice(0, 15).map((r) => (
                      <TableRow key={r.id}>
                        <TableCell>{format(new Date(r.reported_at), "MMM d, yyyy")}</TableCell>
                        <TableCell sx={{ fontWeight: 500 }}>{r.student?.first_name} {r.student?.last_name}</TableCell>
                        <TableCell sx={{ textTransform: 'capitalize' }}>{r.category?.replace("_", " ") || "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge className={severityColors[r.severity || ""] || ""}>{r.severity || "-"}</Badge></TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge className={welfareStatusColors[r.status || ""] || ""}>{r.status || "-"}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <EmptyState
                  icon={WarningIcon}
                  title="No records"
                  description="There are no welfare records to display."
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
