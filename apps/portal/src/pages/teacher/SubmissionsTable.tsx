import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import PersonIcon from "@mui/icons-material/Person";
import ReplayIcon from "@mui/icons-material/Replay";
import VisibilityIcon from "@mui/icons-material/Visibility";
import PeopleIcon from "@mui/icons-material/People";
import { format } from "date-fns";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { SubmissionStatus } from "@/types/database";
import Box from "@mui/material/Box";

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

interface Submission {
  id: string;
  status: SubmissionStatus;
  is_late?: boolean | null;
  submitted_at?: string | null;
  score: number | null;
  grade?: string | null;
  files?: string[];
  // Backend (listForAssignment) returns a flat student_name; the nested
  // student shape is kept for forward-compat with SubmissionWithDetails.
  student_name?: string;
  student?: {
    profile?: { full_name?: string };
    admission_number?: string;
  };
}

interface SubmissionsTableProps {
  submissions?: Submission[];
  totalPoints: number;
  total: number;
  assignmentId: string;
  onNavigate: (path: string) => void;
  onGrade: (submission: Submission) => void;
  onReturn: (submission: Submission) => void;
}

export function SubmissionsTable({
  submissions,
  totalPoints,
  total,
  assignmentId,
  onNavigate,
  onGrade,
  onReturn,
}: SubmissionsTableProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Submissions</CardTitle>
        <CardDescription>
          {submissions?.length || 0} of {total} submissions shown
        </CardDescription>
      </CardHeader>
      <CardContent>
        {submissions && submissions.length > 0 ? (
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
              {submissions.map((submission) => (
                <TableRow key={submission.id}>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <PersonIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                      <div>
                        <Box sx={{ fontWeight: 500 }}>
                          {submission.student_name ||
                            submission.student?.profile?.full_name ||
                            "Unknown"}
                        </Box>
                        {submission.student?.admission_number && (
                          <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                            {submission.student.admission_number}
                          </Box>
                        )}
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
                        {submission.score}/{totalPoints}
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
                        aria-label="View submission"
                        onClick={() =>
                          onNavigate(`/teacher/assignments/${assignmentId}/submissions/${submission.id}`)
                        }
                      >
                        <VisibilityIcon sx={{ height: 16, width: 16 }} />
                      </Button>
                      {(submission.status === "submitted" || submission.status === "late") && (
                        <>
                          <Button size="sm" variant="outline" onClick={() => onGrade(submission)}>
                            <CheckCircleIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                            Grade
                          </Button>
                          <Button size="sm" variant="ghost" aria-label="Return submission" onClick={() => onReturn(submission)}>
                            <ReplayIcon sx={{ height: 16, width: 16 }} />
                          </Button>
                        </>
                      )}
                      {submission.status === "graded" && (
                        <Button size="sm" variant="ghost" onClick={() => onGrade(submission)}>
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
  );
}
