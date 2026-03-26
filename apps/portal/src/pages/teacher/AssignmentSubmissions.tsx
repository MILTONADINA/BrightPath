/**
 * Teacher Assignment Submissions Page
 * View and grade student submissions for an assignment
 */

import { useState } from "react";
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
import {
  useAssignment,
  useAssignmentSubmissions,
  useGradeSubmission,
  useReturnSubmission,
  useBulkDownloadSubmissions,
} from "@/hooks/useAssignments";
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
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import type { SubmissionWithDetails } from "@/hooks/useAssignments";
import type { SubmissionStatus } from "@/types/database";
import Box from "@mui/material/Box";

export default function AssignmentSubmissions() {
  const { assignmentId } = useParams<{ assignmentId: string }>();
  const navigate = useNavigate();

  const [statusFilter, setStatusFilter] = useState<SubmissionStatus | "all">(
    "all"
  );
  const [selectedSubmission, setSelectedSubmission] =
    useState<SubmissionWithDetails | null>(null);
  const [gradeDialogOpen, setGradeDialogOpen] = useState(false);
  const [gradeScore, setGradeScore] = useState<number>(0);
  const [gradeGrade, setGradeGrade] = useState<string>("");
  const [gradeFeedback, setGradeFeedback] = useState<string>("");
  const [returnDialogOpen, setReturnDialogOpen] = useState(false);
  const [returnFeedback, setReturnFeedback] = useState<string>("");

  // Fetch assignment and submissions
  const { data: assignment, isLoading: loadingAssignment } = useAssignment(
    assignmentId || ""
  );
  const { data: submissions, isLoading: loadingSubmissions } =
    useAssignmentSubmissions(assignmentId || "");

  // Mutations
  const gradeSubmission = useGradeSubmission();
  const returnSubmission = useReturnSubmission();
  const bulkDownload = useBulkDownloadSubmissions();

  const isLoading = loadingAssignment || loadingSubmissions;

  // Filter submissions
  const filteredSubmissions = submissions?.filter((s) => {
    if (statusFilter === "all") return true;
    return s.status === statusFilter;
  });

  // Calculate stats
  const stats = {
    total: submissions?.length || 0,
    submitted:
      submissions?.filter(
        (s) => s.status === "submitted" || s.status === "late"
      ).length || 0,
    graded: submissions?.filter((s) => s.status === "graded").length || 0,
    returned: submissions?.filter((s) => s.status === "returned").length || 0,
    notSubmitted:
      submissions?.filter(
        (s) => s.status === "not_started" || s.status === "in_progress"
      ).length || 0,
  };

  const getStatusBadge = (status: SubmissionStatus, isLate?: boolean) => {
    switch (status) {
      case "not_started":
        return <Badge variant="outline">Not Started</Badge>;
      case "in_progress":
        return <Badge variant="secondary">In Progress</Badge>;
      case "submitted":
        return isLate ? (
          <Badge variant="default" sx={{ bgcolor: 'warning.main' }}>
            Submitted Late
          </Badge>
        ) : (
          <Badge variant="default" sx={{ bgcolor: 'success.main' }}>
            Submitted
          </Badge>
        );
      case "late":
        return (
          <Badge variant="default" sx={{ bgcolor: 'warning.main' }}>
            Submitted Late
          </Badge>
        );
      case "graded":
        return (
          <Badge variant="default" sx={{ bgcolor: 'primary.main' }}>
            Graded
          </Badge>
        );
      case "returned":
        return <Badge variant="secondary">Returned</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const openGradeDialog = (submission: SubmissionWithDetails) => {
    setSelectedSubmission(submission);
    setGradeScore(submission.score || 0);
    setGradeGrade(submission.grade || "");
    setGradeFeedback(submission.feedback || "");
    setGradeDialogOpen(true);
  };

  const openReturnDialog = (submission: SubmissionWithDetails) => {
    setSelectedSubmission(submission);
    setReturnFeedback("");
    setReturnDialogOpen(true);
  };

  const handleGrade = async () => {
    if (!selectedSubmission) return;

    await gradeSubmission.mutateAsync({
      submission_id: selectedSubmission.id,
      score: gradeScore,
      grade: gradeGrade || undefined,
      feedback: gradeFeedback || undefined,
      return_to_student: true,
    });

    setGradeDialogOpen(false);
    setSelectedSubmission(null);
  };

  const handleReturn = async () => {
    if (!selectedSubmission) return;

    await returnSubmission.mutateAsync({
      submissionId: selectedSubmission.id,
      feedback: returnFeedback || undefined,
    });

    setReturnDialogOpen(false);
    setSelectedSubmission(null);
  };

  const downloadAllSubmissions = () => {
    if (!assignmentId) return;
    bulkDownload.mutate(assignmentId);
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <LoadingSpinner />
      </Box>
    );
  }

  if (!assignment) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Button
          variant="ghost"
          onClick={() => navigate("/teacher/assignments")}
        >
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
        title={assignment.title}
        description={`${assignment.course?.name} • ${assignment.class_section?.name}`}
      />

      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
        <Button variant="outline" onClick={downloadAllSubmissions}>
          <DownloadIcon sx={{ height: 16, width: 16, mr: 1 }} />
          Download All
        </Button>
      </Box>

      {/* Stats */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(5, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Total Students
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.total}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Submitted
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
              {stats.submitted}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Graded
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>
              {stats.graded}
            </Box>
            {stats.total > 0 && (
              <Progress
                value={(stats.graded / stats.total) * 100}
                sx={{ mt: 1, height: 4 }}
              />
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Returned
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.returned}</Box>
          </CardContent>
        </Card>
        <Card className={stats.notSubmitted > 0 ? "border-destructive" : ""}>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Not Submitted
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'error.main' }}>
              {stats.notSubmitted}
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Filter */}
      <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
        <Select
          value={statusFilter}
          onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}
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
            {filteredSubmissions?.length || 0} of {stats.total} submissions
            shown
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filteredSubmissions && filteredSubmissions.length > 0 ? (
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
                {filteredSubmissions.map((submission) => (
                  <TableRow key={submission.id}>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <PersonIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                        <div>
                          <Box sx={{ fontWeight: 500 }}>
                            {submission.student?.profile?.full_name ||
                              "Unknown"}
                          </Box>
                          <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                            {submission.student?.admission_number}
                          </Box>
                        </div>
                      </Box>
                    </TableCell>
                    <TableCell>
                      {getStatusBadge(
                        submission.status,
                        submission.is_late ?? undefined
                      )}
                    </TableCell>
                    <TableCell>
                      {submission.submitted_at
                        ? format(
                            new Date(submission.submitted_at),
                            "MMM d, h:mm a"
                          )
                        : "-"}
                    </TableCell>
                    <TableCell>
                      {submission.score !== null ? (
                        <Box component="span" sx={{ fontWeight: 500 }}>
                          {submission.score}/{assignment.total_points}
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
                            navigate(
                              `/teacher/assignments/${assignmentId}/submissions/${submission.id}`
                            )
                          }
                        >
                          <VisibilityIcon sx={{ height: 16, width: 16 }} />
                        </Button>
                        {(submission.status === "submitted" ||
                          submission.status === "late") && (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openGradeDialog(submission)}
                            >
                              <CheckCircleIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                              Grade
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => openReturnDialog(submission)}
                            >
                              <ReplayIcon sx={{ height: 16, width: 16 }} />
                            </Button>
                          </>
                        )}
                        {submission.status === "graded" && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => openGradeDialog(submission)}
                          >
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

      {/* Grade Dialog */}
      <Dialog open={gradeDialogOpen} onOpenChange={setGradeDialogOpen}>
        <DialogContent sx={{ maxWidth: 'md' }}>
          <DialogHeader>
            <DialogTitle>Grade Submission</DialogTitle>
            <DialogDescription>
              {selectedSubmission?.student?.profile?.full_name}
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="score">
                  Score (out of {assignment.total_points})
                </Label>
                <Input
                  id="score"
                  type="number"
                  min={0}
                  max={assignment.total_points || 100}
                  value={gradeScore}
                  onChange={(e) => setGradeScore(parseInt(e.target.value))}
                />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="grade">Grade (optional)</Label>
                <Select value={gradeGrade} onValueChange={setGradeGrade}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="A+">A+</SelectItem>
                    <SelectItem value="A">A</SelectItem>
                    <SelectItem value="A-">A-</SelectItem>
                    <SelectItem value="B+">B+</SelectItem>
                    <SelectItem value="B">B</SelectItem>
                    <SelectItem value="B-">B-</SelectItem>
                    <SelectItem value="C+">C+</SelectItem>
                    <SelectItem value="C">C</SelectItem>
                    <SelectItem value="C-">C-</SelectItem>
                    <SelectItem value="D">D</SelectItem>
                    <SelectItem value="F">F</SelectItem>
                  </SelectContent>
                </Select>
              </Box>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="feedback">Feedback</Label>
              <Textarea
                id="feedback"
                placeholder="Provide feedback for the student..."
                value={gradeFeedback}
                onChange={(e) => setGradeFeedback(e.target.value)}
                rows={4}
              />
            </Box>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setGradeDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleGrade} disabled={gradeSubmission.isPending}>
              {gradeSubmission.isPending ? "Saving..." : "Save Grade"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Return Dialog */}
      <Dialog open={returnDialogOpen} onOpenChange={setReturnDialogOpen}>
        <DialogContent sx={{ maxWidth: 'md' }}>
          <DialogHeader>
            <DialogTitle>Return for Revision</DialogTitle>
            <DialogDescription>
              Return this submission to{" "}
              {selectedSubmission?.student?.profile?.full_name} for revision.
              They will be able to resubmit.
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="returnFeedback">Feedback (required)</Label>
              <Textarea
                id="returnFeedback"
                placeholder="Explain what needs to be revised..."
                value={returnFeedback}
                onChange={(e) => setReturnFeedback(e.target.value)}
                rows={4}
              />
            </Box>
          </Box>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setReturnDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleReturn}
              disabled={returnSubmission.isPending || !returnFeedback.trim()}
            >
              {returnSubmission.isPending
                ? "Returning..."
                : "Return to Student"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
