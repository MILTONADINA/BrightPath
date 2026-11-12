import { useState, useEffect, useCallback, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { isPast } from "date-fns";
import { studentPortalService } from "@/lib/api/student-portal";
import { useAuth } from "@/contexts/AuthContext";
import {
  useAssignment,
  useStudentSubmission,
  useSubmitAssignment,
  useSaveAssignmentDraft,
  useUploadSubmissionFile,
  useDeleteFile,
} from "@/hooks/useAssignments";
import { useDropzone } from "react-dropzone";
import { toast } from "sonner";
import { prodConsole } from "@/lib/production-logger";
import { toStudentAssignmentView, toStudentSubmissionView } from "./student-assignment-view";

export function useStudentAssignmentDetail() {
  const { assignmentId } = useParams<{ assignmentId: string }>();
  const navigate = useNavigate();
  const { profile } = useAuth();

  const [textContent, setTextContent] = useState("");
  const [submissionNotes, setSubmissionNotes] = useState("");
  const [showSubmitDialog, setShowSubmitDialog] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Get student ID
  const { data: studentData, isLoading: studentLoading, error: studentError, refetch: refetchStudent } = useQuery({
    queryKey: ["student-for-assignment", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return null;
      return studentPortalService.getStudentProfile(profile.id);
    },
    enabled: !!profile?.id,
  });

  const studentId = studentData?.id || "";

  // Get assignment details
  const { data: assignmentData, isLoading: assignmentLoading, error: assignmentError, refetch: refetchAssignment } = useAssignment(
    assignmentId || ""
  );
  const assignment = useMemo(
    () => (assignmentData ? toStudentAssignmentView(assignmentData) : undefined),
    [assignmentData],
  );

  // Get existing submission
  const { data: submissionData, isLoading: submissionLoading, error: submissionError, refetch: refetchSubmission } =
    useStudentSubmission(assignmentId || "", studentId);
  const submission = useMemo(() => toStudentSubmissionView(submissionData), [submissionData]);

  // Mutations
  const submitAssignment = useSubmitAssignment();
  const saveDraft = useSaveAssignmentDraft();
  const uploadFile = useUploadSubmissionFile();
  const deleteFile = useDeleteFile();

  const isLoading = studentLoading || assignmentLoading || submissionLoading;

  // Load existing submission content
  useEffect(() => {
    if (submission) {
      // The response column is `submission_text`; `text_content` is the
      // request DTO's name and is never sent back, so this read was always
      // undefined and every reloaded draft came back blank.
      setTextContent(submission.submission_text || "");
      setSubmissionNotes(submission.submission_notes || "");
    }
  }, [submission]);

  function canSubmit(): boolean {
    if (!assignment) return false;
    if (assignment.status !== "published") return false;

    const isOverdue = isPast(new Date(assignment.due_date));
    if (isOverdue && !assignment.allow_late_submission) return false;

    if (assignment.close_date && isPast(new Date(assignment.close_date)))
      return false;

    // Check if already submitted and resubmission not allowed
    if (submission) {
      if (submission.status === "submitted" || submission.status === "late")
        return false;
      if (submission.status === "graded") return false;
      if (submission.status === "returned" && !assignment.allow_resubmission)
        return false;
    }

    return true;
  }

  // File dropzone
  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      if (!assignment) return;

      // Check file limits
      const maxFiles = assignment.max_files || 5;
      const existingCount = submission?.files?.length || 0;
      const newTotal =
        uploadedFiles.length + acceptedFiles.length + existingCount;

      if (newTotal > maxFiles) {
        toast.error(`Maximum ${maxFiles} files allowed`);
        return;
      }

      // Check file sizes
      const maxSize = (assignment.max_file_size_mb || 10) * 1024 * 1024;
      const oversizedFiles = acceptedFiles.filter((f) => f.size > maxSize);
      if (oversizedFiles.length > 0) {
        toast.error(
          `Some files exceed the ${assignment.max_file_size_mb || 10}MB limit`
        );
        return;
      }

      setUploadedFiles((prev) => [...prev, ...acceptedFiles]);
    },
    [assignment, submission?.files?.length, uploadedFiles.length]
  );

  const dropzone = useDropzone({
    onDrop,
    accept: assignment?.allowed_file_types?.reduce<Record<string, string[]>>((acc, type) => {
      const mimeMap: Record<string, string> = {
        pdf: "application/pdf",
        doc: "application/msword",
        docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        jpg: "image/jpeg",
        jpeg: "image/jpeg",
        png: "image/png",
      };
      if (mimeMap[type]) {
        acc[mimeMap[type]] = [`.${type}`];
      }
      return acc;
    }, {}),
    disabled: !canSubmit(),
  });

  const handleSaveDraft = async () => {
    try {
      if (!studentId || !assignmentId) return;

      await saveDraft.mutateAsync({
        assignment_id: assignmentId,
        student_id: studentId,
        text_content: textContent,
        submission_notes: submissionNotes,
      });
    } catch (error: unknown) {
      // The mutation's onError already toasts; swallow the rethrow.
      prodConsole.error("[useStudentAssignmentDetail] handleSaveDraft failed:", error);
    }
  };

  const handleSubmit = async () => {
    if (!studentId || !assignmentId) return;

    // Validate requirements
    if (assignment?.require_text_entry && !textContent.trim()) {
      toast.error("Text entry is required for this assignment");
      return;
    }

    if (
      assignment?.require_file_upload &&
      uploadedFiles.length === 0 &&
      !submission?.files?.length
    ) {
      toast.error("File upload is required for this assignment");
      return;
    }

    setIsSubmitting(true);
    try {
      // First, save/submit the assignment
      const result = await submitAssignment.mutateAsync({
        assignment_id: assignmentId,
        student_id: studentId,
        text_content: textContent,
        submission_notes: submissionNotes,
      });

      // Then upload any new files. The submit endpoint returns the
      // assignment_submissions row whose PK is `id` (there is no submission_id),
      // so a first-time submit dropped all attachments reading the wrong field.
      const submissionId =
        (result as { id?: string })?.id || submission?.id;
      if (submissionId && uploadedFiles.length > 0) {
        for (const file of uploadedFiles) {
          await uploadFile.mutateAsync({
            submissionId,
            file,
          });
        }
        setUploadedFiles([]);
      }

      setShowSubmitDialog(false);
      void navigate("/student/assignments"); // void: router navigation does not reject unhandled
    } catch {
      // Error already handled by mutation
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteExistingFile = async (
    fileId: string,
    storagePath: string
  ) => {
    try {
      await deleteFile.mutateAsync({
        fileId,
        fileType: "submission",
        storagePath,
      });
    } catch (error: unknown) {
      // The mutation's onError already toasts; swallow the rethrow.
      prodConsole.error("[useStudentAssignmentDetail] handleDeleteExistingFile failed:", error);
    }
  };

  const removeUploadedFile = (index: number) => {
    setUploadedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const isOverdue = assignment ? isPast(new Date(assignment.due_date)) : false;
  const isClosed = assignment?.close_date
    ? isPast(new Date(assignment.close_date))
    : false;

  return {
    assignmentId,
    navigate,
    assignment,
    submission,
    isLoading,
    readError: studentError || assignmentError || submissionError,
    refetch: () => Promise.all([refetchStudent(), refetchAssignment(), refetchSubmission()]),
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
  };
}
