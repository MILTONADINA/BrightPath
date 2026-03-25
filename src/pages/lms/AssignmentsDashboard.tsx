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
import Box from "@mui/material/Box";

interface Assignment { id: string; title: string; status?: string; due_date?: string; assignment_type?: string; course?: { name: string }; class?: { name: string }; submission_count?: number; graded_count?: number; }

export default function AssignmentsDashboard() {
  const { t } = useTranslation('pages');
  const { data: assignments, isLoading, error: assignmentsError } = useTeacherAssignments();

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
  const typedAssignments = (assignments || []) as Assignment[];
  const published = typedAssignments.filter(a => a.status === "published");
  const draft = typedAssignments.filter(a => a.status === "draft");
  const closed = typedAssignments.filter(a => a.status === "closed");
  const totalSubmissions = typedAssignments.reduce((s, a) => s + (a.submission_count || 0), 0);

  const statusColors: Record<string, string> = { published: "bg-green-100 text-green-800", draft: "bg-gray-100 text-gray-800", closed: "bg-blue-100 text-blue-800" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Assignments Dashboard" description="View and manage assignments and submissions" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Assignments</CardTitle>
            <AssignmentIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedAssignments.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Published</CardTitle>
            <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{published.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Drafts</CardTitle>
            <PendingActionsIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{draft.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Submissions</CardTitle>
            <GradingIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{totalSubmissions}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Assignments</CardTitle><CardDescription>{typedAssignments.length} assignments</CardDescription></CardHeader>
        <CardContent>
          {typedAssignments.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Title</TableHead><TableHead>Course</TableHead><TableHead>Class</TableHead><TableHead>Due Date</TableHead><TableHead sx={{ textAlign: 'center' }}>Submissions</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedAssignments.slice(0, 20).map((a) => (
                  <TableRow key={a.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{a.title}</TableCell>
                    <TableCell>{a.course?.name || "-"}</TableCell>
                    <TableCell>{a.class?.name || "-"}</TableCell>
                    <TableCell>{a.due_date ? format(new Date(a.due_date), "MMM d, yyyy") : "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{a.submission_count || 0} / {a.graded_count || 0} graded</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge className={statusColors[a.status || ""] || ""}>{a.status || "draft"}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><AssignmentIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No assignments</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
