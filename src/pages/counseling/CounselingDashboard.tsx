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

interface CounselingSession { id: string; date: string; type?: string; status?: string; notes?: string; student?: { first_name?: string; last_name?: string } }
interface WelfareRecord { id: string; category?: string; severity?: string; status?: string; description?: string; reported_at: string; student?: { first_name?: string; last_name?: string } }

export default function CounselingDashboard() {
  const { t } = useTranslation('pages');
  const { data: sessions, isLoading: sessionsLoading, error: sessionsError } = useCounselingSessions();
  const { data: records, isLoading: recLoading, error: recError } = useWelfareRecords();

  const isLoading = sessLoading || recLoading;

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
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
    <div className="space-y-6">
      <PageHeader title="Counseling" description="Manage counseling sessions and welfare" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Sessions</CardTitle>
            <PsychologyIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedSessions.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Scheduled</CardTitle>
            <EventIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-blue-600">{scheduled.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Completed</CardTitle>
            <CheckCircleIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{completed.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Open Cases</CardTitle>
            <WarningIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{openCases.length}</div></CardContent>
        </Card>
      </div>

      <Tabs defaultValue="sessions" className="space-y-4">
        <TabsList><TabsTrigger value="sessions">Sessions</TabsTrigger><TabsTrigger value="welfare">Welfare Records</TabsTrigger></TabsList>

        <TabsContent value="sessions">
          <Card>
            <CardHeader><CardTitle>Counseling Sessions</CardTitle><CardDescription>{typedSessions.length} sessions</CardDescription></CardHeader>
            <CardContent>
              {typedSessions.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Student</TableHead><TableHead>Type</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedSessions.slice(0, 15).map((s) => (
                      <TableRow key={s.id}>
                        <TableCell>{format(new Date(s.date), "MMM d, yyyy")}</TableCell>
                        <TableCell className="font-medium">{s.student?.first_name} {s.student?.last_name}</TableCell>
                        <TableCell className="capitalize">{s.type || "-"}</TableCell>
                        <TableCell className="text-center"><Badge className={sessionStatusColors[s.status || ""] || ""}>{s.status || "-"}</Badge></TableCell>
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
                  <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Student</TableHead><TableHead>Category</TableHead><TableHead className="text-center">Severity</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedRecords.slice(0, 15).map((r) => (
                      <TableRow key={r.id}>
                        <TableCell>{format(new Date(r.reported_at), "MMM d, yyyy")}</TableCell>
                        <TableCell className="font-medium">{r.student?.first_name} {r.student?.last_name}</TableCell>
                        <TableCell className="capitalize">{r.category?.replace("_", " ") || "-"}</TableCell>
                        <TableCell className="text-center"><Badge className={severityColors[r.severity || ""] || ""}>{r.severity || "-"}</Badge></TableCell>
                        <TableCell className="text-center"><Badge className={welfareStatusColors[r.status || ""] || ""}>{r.status || "-"}</Badge></TableCell>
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
    </div>
  );
}
