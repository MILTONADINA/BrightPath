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

interface CounselingSession { id: string; student_id: string; date: string; type: string; status: string; notes?: string; student?: { first_name: string; last_name: string } }
interface WelfareRecord { id: string; student_id: string; category: string; severity: string; status: string; description: string; reported_at: string; student?: { first_name: string; last_name: string } }

export default function CounselingDashboard() {
  const { t } = useTranslation('pages');
  const { data: sessions, isLoading: sessionsLoading, error: sessionsError } = useCounselingSessions();
  const { data: welfareRecords, isLoading: welfareRecordsLoading, error: welfareRecordsError } = useWelfareRecords();

  const isLoading = sessionsLoading || welfareLoading;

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
  const typedSessions = (sessions || []) as CounselingSession[];
  const typedWelfare = (welfareRecords || []) as WelfareRecord[];
  const scheduled = typedSessions.filter(s => s.status === "scheduled");
  const critical = typedWelfare.filter(w => w.severity === "critical" || w.severity === "high");

  const sessionStatusColors: Record<string, string> = { scheduled: "bg-blue-100 text-blue-800", completed: "bg-green-100 text-green-800", cancelled: "bg-gray-100 text-gray-800", no_show: "bg-red-100 text-red-800" };
  const severityColors: Record<string, string> = { low: "bg-green-100 text-green-800", medium: "bg-yellow-100 text-yellow-800", high: "bg-orange-100 text-orange-800", critical: "bg-red-100 text-red-800" };
  const typeColors: Record<string, string> = { academic: "bg-blue-100 text-blue-800", behavioral: "bg-purple-100 text-purple-800", career: "bg-teal-100 text-teal-800", personal: "bg-pink-100 text-pink-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Counseling Dashboard" description="View and manage counseling sessions and welfare records" />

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
            <EventIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{scheduled.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Welfare Cases</CardTitle>
            <FavoriteIcon className="h-4 w-4 text-pink-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-pink-600">{typedWelfare.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Critical/High</CardTitle>
            <AssignmentIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-red-600">{critical.length}</div></CardContent>
        </Card>
      </div>

      <Tabs defaultValue="sessions" className="space-y-4">
        <TabsList><TabsTrigger value="sessions">Sessions</TabsTrigger><TabsTrigger value="welfare">Welfare</TabsTrigger></TabsList>

        <TabsContent value="sessions">
          <Card>
            <CardHeader><CardTitle>Counseling Sessions</CardTitle><CardDescription>{typedSessions.length} sessions</CardDescription></CardHeader>
            <CardContent>
              {typedSessions.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Student</TableHead><TableHead>Type</TableHead><TableHead>Notes</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedSessions.slice(0, 15).map((s) => (
                      <TableRow key={s.id}>
                        <TableCell>{format(new Date(s.date), "MMM d, yyyy")}</TableCell>
                        <TableCell className="font-medium">{s.student ? `${s.student.first_name} ${s.student.last_name}` : s.student_id}</TableCell>
                        <TableCell><Badge className={typeColors[s.type] || ""}>{s.type}</Badge></TableCell>
                        <TableCell>{s.notes?.slice(0, 30) || "-"}</TableCell>
                        <TableCell className="text-center"><Badge className={sessionStatusColors[s.status] || ""}>{s.status}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-8 text-muted-foreground">No sessions</div>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="welfare">
          <Card>
            <CardHeader><CardTitle>Welfare Records</CardTitle><CardDescription>{typedWelfare.length} records</CardDescription></CardHeader>
            <CardContent>
              {typedWelfare.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Student</TableHead><TableHead>Category</TableHead><TableHead>Severity</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedWelfare.slice(0, 15).map((w) => (
                      <TableRow key={w.id}>
                        <TableCell>{format(new Date(w.reported_at), "MMM d, yyyy")}</TableCell>
                        <TableCell className="font-medium">{w.student ? `${w.student.first_name} ${w.student.last_name}` : w.student_id}</TableCell>
                        <TableCell>{w.category}</TableCell>
                        <TableCell><Badge className={severityColors[w.severity] || ""}>{w.severity}</Badge></TableCell>
                        <TableCell className="text-center"><Badge className={sessionStatusColors[w.status] || ""}>{w.status}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-8 text-muted-foreground">No welfare records</div>)}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
