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
          <Badge variant="default" className="bg-yellow-500">
            Submitted Late
          </Badge>
        ) : (
          <Badge variant="default" className="bg-green-500">
            Submitted
          </Badge>
        );
      case "late":
        return (
          <Badge variant="default" className="bg-yellow-500">
            Submitted Late
          </Badge>
        );
      case "graded":
        return (
          <Badge variant="default" className="bg-blue-500">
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
      <div className="flex items-center justify-center min-h-[400px]">
        <LoadingSpinner />
      </div>
    );
  }

  if (!assignment) {
    return (
      <div className="space-y-6">
        <Button
          variant="ghost"
          onClick={() => navigate("/teacher/assignments")}
        >
          <ArrowBackIcon className="h-4 w-4 mr-2" />
          Back to Assignments
        </Button>
        <Card>
          <CardContent className="py-12 text-center">
            <ErrorIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p className="text-muted-foreground">Assignment not found</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Button variant="ghost" onClick={() => navigate("/teacher/assignments")}>
        <ArrowBackIcon className="h-4 w-4 mr-2" />
        Back to Assignments
      </Button>

      <PageHeader
        title={assignment.title}
        description={`${assignment.course?.name} • ${assignment.class_section?.name}`}
      />

      <div className="flex justify-end mb-4">
        <Button variant="outline" onClick={downloadAllSubmissions}>
          <DownloadIcon className="h-4 w-4 mr-2" />
          Download All
        </Button>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-5">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Students
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.total}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Submitted
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {stats.submitted}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Graded
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">
              {stats.graded}
            </div>
            {stats.total > 0 && (
              <Progress
                value={(stats.graded / stats.total) * 100}
                className="mt-2 h-1"
              />
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Returned
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.returned}</div>
          </CardContent>
        </Card>
        <Card className={stats.notSubmitted > 0 ? "border-destructive" : ""}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Not Submitted
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">
              {stats.notSubmitted}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter */}
      <div className="flex gap-4 items-center">
        <Select
          value={statusFilter}
          onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}
        >
          <SelectTrigger className="w-[200px]">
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
      </div>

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
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredSubmissions.map((submission) => (
                  <TableRow key={submission.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <PersonIcon className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <div className="font-medium">
                            {submission.student?.profile?.full_name ||
                              "Unknown"}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {submission.student?.admission_number}
                          </div>
                        </div>
                      </div>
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
                        <span className="font-medium">
                          {submission.score}/{assignment.total_points}
                          {submission.grade && ` (${submission.grade})`}
                        </span>
                      ) : (
                        "-"
                      )}
                    </TableCell>
                    <TableCell>
                      {submission.files && submission.files.length > 0 ? (
                        <div className="flex items-center gap-1">
                          <InsertDriveFileIcon className="h-4 w-4 text-muted-foreground" />
                          <span>{submission.files.length}</span>
                        </div>
                      ) : (
                        "-"
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            navigate(
                              `/teacher/assignments/${assignmentId}/submissions/${submission.id}`
                            )
                          }
                        >
                          <VisibilityIcon className="h-4 w-4" />
                        </Button>
                        {(submission.status === "submitted" ||
                          submission.status === "late") && (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openGradeDialog(submission)}
                            >
                              <CheckCircleIcon className="h-4 w-4 mr-1" />
                              Grade
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => openReturnDialog(submission)}
                            >
                              <ReplayIcon className="h-4 w-4" />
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
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="py-12 text-center">
              <PeopleIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p className="text-muted-foreground">No submissions found</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Grade Dialog */}
      <Dialog open={gradeDialogOpen} onOpenChange={setGradeDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Grade Submission</DialogTitle>
            <DialogDescription>
              {selectedSubmission?.student?.profile?.full_name}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid gap-4 grid-cols-2">
              <div className="space-y-2">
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
              </div>
              <div className="space-y-2">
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
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="feedback">Feedback</Label>
              <Textarea
                id="feedback"
                placeholder="Provide feedback for the student..."
                value={gradeFeedback}
                onChange={(e) => setGradeFeedback(e.target.value)}
                rows={4}
              />
            </div>
          </div>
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
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Return for Revision</DialogTitle>
            <DialogDescription>
              Return this submission to{" "}
              {selectedSubmission?.student?.profile?.full_name} for revision.
              They will be able to resubmit.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="returnFeedback">Feedback (required)</Label>
              <Textarea
                id="returnFeedback"
                placeholder="Explain what needs to be revised..."
                value={returnFeedback}
                onChange={(e) => setReturnFeedback(e.target.value)}
                rows={4}
              />
            </div>
          </div>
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
    </div>
  );
}
