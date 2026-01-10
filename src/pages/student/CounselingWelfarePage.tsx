/**
 * Counseling & Welfare
 * Manage counseling sessions and student welfare concerns
 */

import PsychologyIcon from "@mui/icons-material/Psychology";
import { ErrorState } from "@/components/shared/ErrorState";
import FavoriteIcon from "@mui/icons-material/Favorite";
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

interface CounselingSession { id: string; student_id: string; date: string; type: string; status: string; notes?: string; student?: { first_name: string; last_name: string }; }
interface WelfareRecord { id: string; student_id: string; category: string; severity: string; status: string; description: string; reported_at: string; student?: { first_name: string; last_name: string }; }

export default function CounselingWelfarePage() {
  const { t } = useTranslation('pages');
  const { data: sessions, isLoading: sessionsLoading, error: sessionsError } = useCounselingSessions();
  const { data: welfare, isLoading: welfareLoading, error: welfareError } = useWelfareRecords();

  if (sessionsLoading || welfareLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  const typedSessions = (sessions || []) as CounselingSession[];
  const typedWelfare = (welfare || []) as WelfareRecord[];

  const sessionStatusColors: Record<string, string> = { scheduled: "bg-blue-100 text-blue-800", completed: "bg-green-100 text-green-800", cancelled: "bg-gray-100 text-gray-800", no_show: "bg-red-100 text-red-800" };
  const sevColors: Record<string, string> = { low: "bg-green-100 text-green-800", medium: "bg-yellow-100 text-yellow-800", high: "bg-orange-100 text-orange-800", critical: "bg-red-100 text-red-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Counseling & Welfare" description="Manage counseling sessions and student welfare" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Sessions</CardTitle>
            <PsychologyIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedSessions.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Scheduled</CardTitle>
            <CheckCircleIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{typedSessions.filter(s => s.status === "scheduled").length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Open Concerns</CardTitle>
            <WarningIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{typedWelfare.filter(w => w.status === "open").length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Critical</CardTitle>
            <FavoriteIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-red-600">{typedWelfare.filter(w => w.severity === "critical").length}</div></CardContent>
        </Card>
      </div>

      <Tabs defaultValue="sessions" className="space-y-4">
        <TabsList><TabsTrigger value="sessions">Counseling Sessions</TabsTrigger><TabsTrigger value="welfare">Welfare Records</TabsTrigger></TabsList>

        <TabsContent value="sessions">
          <Card>
            <CardHeader><CardTitle>Counseling Sessions</CardTitle><CardDescription>{typedSessions.length} sessions</CardDescription></CardHeader>
            <CardContent>
              {typedSessions.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Student</TableHead><TableHead>Type</TableHead><TableHead className="text-center">Status</TableHead><TableHead>Notes</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedSessions.slice(0, 30).map((session) => (
                      <TableRow key={session.id}>
                        <TableCell>{format(new Date(session.date), "MMM d, yyyy")}</TableCell>
                        <TableCell className="font-medium">{session.student ? `${session.student.first_name} ${session.student.last_name}` : "-"}</TableCell>
                        <TableCell><Badge variant="outline">{session.type}</Badge></TableCell>
                        <TableCell className="text-center"><Badge className={sessionStatusColors[session.status] || ""}>{session.status}</Badge></TableCell>
                        <TableCell className="text-sm text-muted-foreground max-w-xs truncate">{session.notes || "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-12 text-muted-foreground"><PsychologyIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No counseling sessions</p></div>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="welfare">
          <Card>
            <CardHeader><CardTitle>Welfare Records</CardTitle><CardDescription>{typedWelfare.length} records</CardDescription></CardHeader>
            <CardContent>
              {typedWelfare.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Reported</TableHead><TableHead>Student</TableHead><TableHead>Category</TableHead><TableHead className="text-center">Severity</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedWelfare.slice(0, 30).map((record) => (
                      <TableRow key={record.id}>
                        <TableCell>{format(new Date(record.reported_at), "MMM d, yyyy")}</TableCell>
                        <TableCell className="font-medium">{record.student ? `${record.student.first_name} ${record.student.last_name}` : "-"}</TableCell>
                        <TableCell><Badge variant="outline">{record.category}</Badge></TableCell>
                        <TableCell className="text-center"><Badge className={sevColors[record.severity] || ""}>{record.severity}</Badge></TableCell>
                        <TableCell className="text-center"><Badge variant="outline">{record.status}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-12 text-muted-foreground"><FavoriteIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No welfare records</p></div>)}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
