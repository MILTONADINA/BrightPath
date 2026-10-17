/**
 * Hook for assignment submissions data fetching, grading, and return mutations
 */

import { useState, useMemo } from "react";
import {
  useAssignment,
  useAssignmentSubmissions as useAssignmentSubmissionsQuery,
  useGradeSubmission,
  useReturnSubmission,
  useBulkDownloadSubmissions,
} from "@/hooks/useAssignments";
import type { SubmissionWithDetails } from "@/hooks/useAssignments";
import type { SubmissionStatus } from "@/types/database";
import { parseGradeScore } from "@/components/teacher/gradeScore";

export function useAssignmentSubmissionsData(assignmentId: string) {
  const [statusFilter, setStatusFilter] = useState<SubmissionStatus | "all">("all");
  const [selectedSubmission, setSelectedSubmission] =
    useState<SubmissionWithDetails | null>(null);
  const [gradeDialogOpen, setGradeDialogOpen] = useState(false);
  const [gradeScore, setGradeScore] = useState<string>("0");
  const [gradeGrade, setGradeGrade] = useState<string>("");
  const [gradeFeedback, setGradeFeedback] = useState<string>("");
  const [returnDialogOpen, setReturnDialogOpen] = useState(false);
  const [returnFeedback, setReturnFeedback] = useState<string>("");

  // Fetch assignment and submissions
  const { data: assignment, isLoading: loadingAssignment, error: assignmentError } = useAssignment(
    assignmentId || ""
  );
  const { data: submissions, isLoading: loadingSubmissions, error: submissionsError } =
    useAssignmentSubmissionsQuery(assignmentId || "");

  // Mutations
  const gradeSubmission = useGradeSubmission();
  const returnSubmission = useReturnSubmission();
  const bulkDownload = useBulkDownloadSubmissions();

  const isLoading = loadingAssignment || loadingSubmissions;
  const error = assignmentError || submissionsError;

  // Filter submissions
  const filteredSubmissions = useMemo(
    () =>
      submissions?.filter((s) => {
        if (statusFilter === "all") return true;
        return s.status === statusFilter;
      }),
    [submissions, statusFilter]
  );

  // Calculate stats
  const stats = useMemo(
    () => ({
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
    }),
    [submissions]
  );

  const openGradeDialog = (submission: SubmissionWithDetails) => {
    setSelectedSubmission(submission);
    setGradeScore(String(submission.score ?? 0));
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
      score: parseGradeScore(gradeScore, Number(assignment?.max_score ?? 0)),
      grade: gradeGrade || undefined,
      feedback: gradeFeedback || undefined,
      // R70: the Grade dialog FINALIZES a grade (status='graded'). Sending
      // return_to_student:true persisted status='returned', which reopens the
      // submission and WIPES the score/feedback on resubmit (assignment-submit
      // helper clearGrade) — the separate handleReturn/ReturnDialog path is the
      // one that returns a submission for revision.
      return_to_student: false,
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

  return {
    assignment,
    isLoading,
    error,
    filteredSubmissions,
    stats,
    statusFilter,
    setStatusFilter,
    // Grade dialog
    gradeDialogOpen,
    setGradeDialogOpen,
    selectedSubmission,
    gradeScore,
    setGradeScore,
    gradeGrade,
    setGradeGrade,
    gradeFeedback,
    setGradeFeedback,
    openGradeDialog,
    handleGrade,
    gradeSubmission,
    // Return dialog
    returnDialogOpen,
    setReturnDialogOpen,
    returnFeedback,
    setReturnFeedback,
    openReturnDialog,
    handleReturn,
    returnSubmission,
    // Bulk actions
    downloadAllSubmissions,
  };
}
