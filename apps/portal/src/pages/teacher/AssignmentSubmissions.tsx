/**
 * Teacher Assignment Submissions Page
 * View and grade student submissions for an assignment
 */

import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DownloadIcon from "@mui/icons-material/Download";
import ErrorIcon from "@mui/icons-material/Error";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import PeopleIcon from "@mui/icons-material/People";
import PersonIcon from "@mui/icons-material/Person";
import ReplayIcon from "@mui/icons-material/Replay";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { useParams, useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { SubmissionStatus } from "@/types/database";
import Box from "@mui/material/Box";
import MuiAlert from "@mui/material/Alert";
import { useAssignmentSubmissionsData } from "@/hooks/useAssignmentSubmissions";
import { GradeDialog, ReturnDialog } from "@/components/teacher/SubmissionGradingDialog";

const getStatusBadge = (status: SubmissionStatus, isLate?: boolean) => {
  switch (status) {
    case "not_started":
      return <Badge variant="outline">Not Started</Badge>;
    case "in_progress":
      return <Badge variant="secondary">In Progress</Badge>;
    case "submitted":
      return isLate ? (
        <Badge variant="default" sx={{ bgcolor: 'warning.main' }}>Submitted Late</Badge>
      ) : (
        <Badge variant="default" sx={{ bgcolor: 'success.main' }}>Submitted</Badge>
      );
    case "late":
      return <Badge variant="default" sx={{ bgcolor: 'warning.main' }}>Submitted Late</Badge>;
    case "graded":
      return <Badge variant="default" sx={{ bgcolor: 'primary.main' }}>Graded</Badge>;
    case "returned":
      return <Badge variant="secondary">Returned</Badge>;
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
};

export default function AssignmentSubmissions() {
  const { assignmentId } = useParams<{ assignmentId: string }>();
  const navigate = useNavigate();
  const data = useAssignmentSubmissionsData(assignmentId || "");

  if (data.isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <LoadingSpinner />
      </Box>
    );
  }

  if (data.error) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Button variant="ghost" onClick={() => navigate("/teacher/assignments")}>
          <ArrowBackIcon sx={{ height: 16, width: 16, mr: 1 }} />
          Back to Assignments
        </Button>
        <MuiAlert severity="error">
          Failed to load submissions: {data.error.message || "An unexpected error occurred"}
        </MuiAlert>
      </Box>
    );
  }

  if (!data.assignment) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Button variant="ghost" onClick={() => navigate("/teacher/assignments")}>
          <ArrowBackIcon sx={{ height: 16, width: 16, mr: 1 }} />
          Back to Assignments
        </Button>
        <Card>
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <ErrorIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
            <Box component="p" sx={{ color: 'text.secondary' }}>Assignment not found</Box>
          </CardContent>
        </Card>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Button variant="ghost" onClick={() => navigate("/teacher/assignments")}>
        <ArrowBackIcon sx={{ height: 16, width: 16, mr: 1 }} />
        Back to Assignments
      </Button>

      <PageHeader
        title={data.assignment.title}
        description={`${data.assignment.course?.name} • ${data.assignment.class_section?.name}`}
      />

      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
        <Button variant="outline" onClick={data.downloadAllSubmissions}>
          <DownloadIcon sx={{ height: 16, width: 16, mr: 1 }} />
          Download All
        </Button>
      </Box>

      {/* Stats */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(5, 1fr)' }, display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Total Students</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{data.stats.total}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Submitted</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{data.stats.submitted}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Graded</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>{data.stats.graded}</Box>
            {data.stats.total > 0 && (
              <Progress value={(data.stats.graded / data.stats.total) * 100} sx={{ mt: 1, height: 4 }} />
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Returned</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{data.stats.returned}</Box>
          </CardContent>
        </Card>
        <Card className={data.stats.notSubmitted > 0 ? "border-destructive" : ""}>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Not Submitted</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'error.main' }}>{data.stats.notSubmitted}</Box>
          </CardContent>
        </Card>
      </Box>

      {/* Filter */}
      <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
        <Select
          value={data.statusFilter}
          onValueChange={(v) => data.setStatusFilter(v as typeof data.statusFilter)}
        >
          <SelectTrigger sx={{ width: '200px' }}>
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Submissions</SelectItem>
            <SelectItem value="submitted">Submitted</SelectItem>
            <SelectItem value="late">Late</SelectItem>
            <SelectItem value="graded">Graded</SelectItem>
            <SelectItem value="returned">Returned</SelectItem>
            <SelectItem value="not_started">Not Started</SelectItem>
          </SelectContent>
        </Select>
      </Box>

      {/* Submissions Table */}
      <Card>
        <CardHeader>
          <CardTitle>Submissions</CardTitle>
          <CardDescription>
            {data.filteredSubmissions?.length || 0} of {data.stats.total} submissions shown
          </CardDescription>
        </CardHeader>
        <CardContent>
          {data.filteredSubmissions && data.filteredSubmissions.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Submitted</TableHead>
                  <TableHead>Score</TableHead>
                  <TableHead>Files</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.filteredSubmissions.map((submission) => (
                  <TableRow key={submission.id}>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <PersonIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                        <div>
                          <Box sx={{ fontWeight: 500 }}>
                            {submission.student?.profile?.full_name || "Unknown"}
                          </Box>
                          <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                            {submission.student?.admission_number}
                          </Box>
                        </div>
                      </Box>
                    </TableCell>
                    <TableCell>
                      {getStatusBadge(submission.status, submission.is_late ?? undefined)}
                    </TableCell>
                    <TableCell>
                      {submission.submitted_at
                        ? format(new Date(submission.submitted_at), "MMM d, h:mm a")
                        : "-"}
                    </TableCell>
                    <TableCell>
                      {submission.score !== null ? (
                        <Box component="span" sx={{ fontWeight: 500 }}>
                          {submission.score}/{data.assignment.total_points}
                          {submission.grade && ` (${submission.grade})`}
                        </Box>
                      ) : (
                        "-"
                      )}
                    </TableCell>
                    <TableCell>
                      {submission.files && submission.files.length > 0 ? (
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          <InsertDriveFileIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                          <span>{submission.files.length}</span>
                        </Box>
                      ) : (
                        "-"
                      )}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 1 }}>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            navigate(`/teacher/assignments/${assignmentId}/submissions/${submission.id}`)
                          }
                        >
                          <VisibilityIcon sx={{ height: 16, width: 16 }} />
                        </Button>
                        {(submission.status === "submitted" || submission.status === "late") && (
                          <>
                            <Button size="sm" variant="outline" onClick={() => data.openGradeDialog(submission)}>
                              <CheckCircleIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                              Grade
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => data.openReturnDialog(submission)}>
                              <ReplayIcon sx={{ height: 16, width: 16 }} />
                            </Button>
                          </>
                        )}
                        {submission.status === "graded" && (
                          <Button size="sm" variant="ghost" onClick={() => data.openGradeDialog(submission)}>
                            Edit Grade
                          </Button>
                        )}
                      </Box>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <Box sx={{ py: 6, textAlign: 'center' }}>
              <PeopleIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
              <Box component="p" sx={{ color: 'text.secondary' }}>No submissions found</Box>
            </Box>
          )}
        </CardContent>
      </Card>

      <GradeDialog
        open={data.gradeDialogOpen}
        onOpenChange={data.setGradeDialogOpen}
        selectedSubmission={data.selectedSubmission}
        totalPoints={data.assignment.total_points}
        gradeScore={data.gradeScore}
        onGradeScoreChange={data.setGradeScore}
        gradeGrade={data.gradeGrade}
        onGradeGradeChange={data.setGradeGrade}
        gradeFeedback={data.gradeFeedback}
        onGradeFeedbackChange={data.setGradeFeedback}
        onSubmit={data.handleGrade}
        isPending={data.gradeSubmission.isPending}
      />

      <ReturnDialog
        open={data.returnDialogOpen}
        onOpenChange={data.setReturnDialogOpen}
        selectedSubmission={data.selectedSubmission}
        returnFeedback={data.returnFeedback}
        onReturnFeedbackChange={data.setReturnFeedback}
        onSubmit={data.handleReturn}
        isPending={data.returnSubmission.isPending}
      />
    </Box>
  );
}
