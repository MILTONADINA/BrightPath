/**
 * Assignments Dashboard
 * View and manage assignments and submissions
 */

import AssignmentIcon from "@mui/icons-material/Assignment";
import { ErrorState } from "@/components/shared/ErrorState";
import GradingIcon from "@mui/icons-material/Grading";
import PendingActionsIcon from "@mui/icons-material/PendingActions";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useTeacherAssignments } from "@/hooks/useAssignments";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface Assignment { id: string; title: string; status?: string; due_date?: string; assignment_type?: string; course?: { name: string }; class?: { name: string }; submission_count?: number; graded_count?: number; }

export default function AssignmentsDashboard() {
  const { t } = useTranslation('pages');
  const { data: assignments, isLoading, error: assignmentsError } = useTeacherAssignments();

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
  const typedAssignments = (assignments || []) as Assignment[];
  const published = typedAssignments.filter(a => a.status === "published");
  const draft = typedAssignments.filter(a => a.status === "draft");
  const closed = typedAssignments.filter(a => a.status === "closed");
  const totalSubmissions = typedAssignments.reduce((s, a) => s + (a.submission_count || 0), 0);

  const statusColors: Record<string, string> = { published: "bg-green-100 text-green-800", draft: "bg-gray-100 text-gray-800", closed: "bg-blue-100 text-blue-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Assignments Dashboard" description="View and manage assignments and submissions" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Assignments</CardTitle>
            <AssignmentIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedAssignments.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Published</CardTitle>
            <CheckCircleIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{published.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Drafts</CardTitle>
            <PendingActionsIcon className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-yellow-600">{draft.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Submissions</CardTitle>
            <GradingIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{totalSubmissions}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Assignments</CardTitle><CardDescription>{typedAssignments.length} assignments</CardDescription></CardHeader>
        <CardContent>
          {typedAssignments.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Title</TableHead><TableHead>Course</TableHead><TableHead>Class</TableHead><TableHead>Due Date</TableHead><TableHead className="text-center">Submissions</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedAssignments.slice(0, 20).map((a) => (
                  <TableRow key={a.id}>
                    <TableCell className="font-medium">{a.title}</TableCell>
                    <TableCell>{a.course?.name || "-"}</TableCell>
                    <TableCell>{a.class?.name || "-"}</TableCell>
                    <TableCell>{a.due_date ? format(new Date(a.due_date), "MMM d, yyyy") : "-"}</TableCell>
                    <TableCell className="text-center">{a.submission_count || 0} / {a.graded_count || 0} graded</TableCell>
                    <TableCell className="text-center"><Badge className={statusColors[a.status || ""] || ""}>{a.status || "draft"}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><AssignmentIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No assignments</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
