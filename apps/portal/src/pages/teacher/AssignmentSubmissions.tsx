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
import { SubmissionsTable } from "./SubmissionsTable";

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
      <SubmissionsTable
        submissions={data.filteredSubmissions}
        totalPoints={data.assignment.total_points}
        total={data.stats.total}
        assignmentId={assignmentId || ""}
        onNavigate={navigate}
        onGrade={data.openGradeDialog}
        onReturn={data.openReturnDialog}
      />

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
