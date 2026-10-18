import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ErrorIcon from "@mui/icons-material/Error";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import Box from "@mui/material/Box";
import { useStudentAssignmentDetail } from "./hooks/useStudentAssignmentDetail";
import { StudentAssignmentInfo, StudentAssignmentSidebar } from "./StudentAssignmentInfo";
import { StudentAssignmentSubmission } from "./StudentAssignmentSubmission";
import { StudentAssignmentFeedback } from "./StudentAssignmentFeedback";
import { ErrorState } from "@/components/shared/ErrorState";

export default function StudentAssignmentDetail() {
  const {
    navigate,
    assignment,
    submission,
    isLoading,
    readError,
    refetch,
    isOverdue,
    isClosed,
    textContent,
    setTextContent,
    submissionNotes,
    setSubmissionNotes,
    showSubmitDialog,
    setShowSubmitDialog,
    uploadedFiles,
    isSubmitting,
    canSubmit,
    handleSaveDraft,
    handleSubmit,
    handleDeleteExistingFile,
    removeUploadedFile,
    saveDraft,
    dropzone,
  } = useStudentAssignmentDetail();

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <LoadingSpinner />
      </Box>
    );
  }

  // INV-TRUTH-001: an assignment/submission outage must not become "not found"
  // or a blank draft that the student can overwrite.
  if (readError) return <ErrorState error={readError} title="Failed to load assignment"
    retry={() => void refetch()} />;

  if (!assignment) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Button
          variant="ghost"
          onClick={() => { void navigate("/student/assignments"); /* void: router navigation does not reject unhandled */ }}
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
      <Button variant="ghost" onClick={() => { void navigate("/student/assignments"); /* void: router navigation does not reject unhandled */ }}>
        <ArrowBackIcon sx={{ height: 16, width: 16, mr: 1 }} />
        Back to Assignments
      </Button>

      <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 3 }}>
        {/* Main Content */}
        <Box sx={{ gridColumn: { lg: 'span 2' } ,  display: 'flex', flexDirection: 'column', gap: 3 }}>
          <StudentAssignmentInfo
            assignment={assignment}
            submission={submission}
            isOverdue={isOverdue}
          />

          <StudentAssignmentSubmission
            assignment={assignment}
            submission={submission}
            canSubmit={canSubmit()}
            textContent={textContent}
            setTextContent={setTextContent}
            submissionNotes={submissionNotes}
            setSubmissionNotes={setSubmissionNotes}
            uploadedFiles={uploadedFiles}
            removeUploadedFile={removeUploadedFile}
            handleDeleteExistingFile={(fileId, storagePath) => { void handleDeleteExistingFile(fileId, storagePath); }}
            handleSaveDraft={() => { void handleSaveDraft(); }}
            saveDraftPending={saveDraft.isPending}
            setShowSubmitDialog={setShowSubmitDialog}
            dropzone={dropzone}
          />

          <StudentAssignmentFeedback
            assignment={assignment}
            submission={submission}
            isOverdue={isOverdue}
            isClosed={isClosed}
            canSubmit={canSubmit()}
          />
        </Box>

        {/* Sidebar */}
        <StudentAssignmentSidebar
          assignment={assignment}
          isOverdue={isOverdue}
        />
      </Box>

      {/* Submit Confirmation Dialog */}
      <Dialog open={showSubmitDialog} onOpenChange={setShowSubmitDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Submit Assignment</DialogTitle>
            <DialogDescription>
              Are you sure you want to submit this assignment?
              {!assignment.allow_resubmission && (
                <Box component="span" sx={{ display: 'block', mt: 1, color: 'error.main' }}>
                  Note: Resubmissions are not allowed for this assignment.
                </Box>
              )}
            </DialogDescription>
          </DialogHeader>
          {isOverdue && (
            <Alert variant="destructive">
              <ErrorIcon sx={{ height: 16, width: 16 }} />
              <AlertTitle>Late Submission</AlertTitle>
              <AlertDescription>
                This submission is past the due date.
                {assignment.late_penalty_percent &&
                  assignment.late_penalty_percent > 0 && (
                    <span>
                      {" "}
                      A {assignment.late_penalty_percent}% penalty may be
                      applied.
                    </span>
                  )}
              </AlertDescription>
            </Alert>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowSubmitDialog(false)}
            >
              Cancel
            </Button>
            <Button onClick={() => { void handleSubmit(); }} disabled={isSubmitting}>
              {isSubmitting ? "Submitting..." : "Submit Now"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
