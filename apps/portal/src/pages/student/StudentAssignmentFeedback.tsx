import ChatIcon from "@mui/icons-material/Chat";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import ErrorIcon from "@mui/icons-material/Error";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import Box from "@mui/material/Box";
import type { StudentAssignmentView, StudentSubmissionView } from "./types";

interface StudentAssignmentFeedbackProps {
  assignment: StudentAssignmentView;
  submission: StudentSubmissionView | null;
  isOverdue: boolean;
  isClosed: boolean;
  canSubmit: boolean;
}

export function StudentAssignmentFeedback({
  assignment,
  submission,
  isOverdue,
  isClosed,
  canSubmit,
}: StudentAssignmentFeedbackProps) {
  // Graded/Returned Feedback
  if (
    submission &&
    (submission.status === "graded" || submission.status === "returned")
  ) {
    return (
      <>
        <Card sx={{ borderColor: 'success.light' }}>
          <CardHeader sx={{ bgcolor: 'success.light', borderTopLeftRadius: 1, borderTopRightRadius: 1 }}>
            <CardTitle sx={{ fontSize: '1.125rem', display: 'flex', alignItems: 'center', gap: 1 }}>
              <EmojiEventsIcon sx={{ height: 20, width: 20, color: 'success.main' }} />
              {submission.status === "graded"
                ? "Graded"
                : "Returned for Revision"}
            </CardTitle>
          </CardHeader>
          <CardContent sx={{ pt: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
            {submission.score !== null && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Box sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'success.main' }}>
                  {submission.score}/{assignment.total_points}
                </Box>
                {submission.grade && (
                  <Badge variant="outline" sx={{ fontSize: '1.125rem', px: 1.5, py: 0.5 }}>
                    {submission.grade}
                  </Badge>
                )}
              </Box>
            )}
            {submission.feedback && (
              <div>
                <Box component="h4" sx={{ fontWeight: 500, mb: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <ChatIcon sx={{ height: 16, width: 16 }} />
                  Teacher Feedback
                </Box>
                <Box sx={{ bgcolor: 'action.hover', p: 2, borderRadius: 1, whiteSpace: 'pre-wrap' }}>
                  {submission.feedback}
                </Box>
              </div>
            )}
            {submission.status === "returned" &&
              assignment.allow_resubmission && (
                <Alert>
                  <ErrorIcon sx={{ height: 16, width: 16 }} />
                  <AlertTitle>Revision Required</AlertTitle>
                  <AlertDescription>
                    Your teacher has returned this assignment. Please
                    review the feedback and resubmit.
                  </AlertDescription>
                </Alert>
              )}
          </CardContent>
        </Card>
      </>
    );
  }

  // Cannot Submit Message
  if (!canSubmit && !submission) {
    return (
      <Alert variant="destructive">
        <ErrorIcon sx={{ height: 16, width: 16 }} />
        <AlertTitle>Submissions Closed</AlertTitle>
        <AlertDescription>
          {isClosed
            ? "This assignment is closed and no longer accepting submissions."
            : isOverdue && !assignment.allow_late_submission
            ? "This assignment is past due and late submissions are not allowed."
            : "You cannot submit to this assignment."}
        </AlertDescription>
      </Alert>
    );
  }

  return null;
}
