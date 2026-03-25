import { useState, useCallback } from "react";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import AttachFileIcon from "@mui/icons-material/AttachFile";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import ChatIcon from "@mui/icons-material/Chat";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CloseIcon from "@mui/icons-material/Close";
import DeleteIcon from "@mui/icons-material/Delete";
import DownloadIcon from "@mui/icons-material/Download";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import ErrorIcon from "@mui/icons-material/Error";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PersonIcon from "@mui/icons-material/Person";
import SaveIcon from "@mui/icons-material/Save";
import SendIcon from "@mui/icons-material/Send";
import UploadIcon from "@mui/icons-material/Upload";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { format, formatDistanceToNow, isPast } from "date-fns";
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
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useDropzone } from "react-dropzone";
import { toast } from "sonner";
import Box from "@mui/material/Box";

export default function StudentAssignmentDetail() {
  const { assignmentId } = useParams<{ assignmentId: string }>();
  const navigate = useNavigate();
  const { profile } = useAuth();

  const [textContent, setTextContent] = useState("");
  const [submissionNotes, setSubmissionNotes] = useState("");
  const [showSubmitDialog, setShowSubmitDialog] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Get student ID
  const { data: studentData, isLoading: studentLoading } = useQuery({
    queryKey: ["student-for-assignment", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return null;
      return studentPortalService.getStudentProfile(profile.id);
    },
    enabled: !!profile?.id,
  });

  const studentId = studentData?.id || "";

  // Get assignment details
  const { data: assignment, isLoading: assignmentLoading } = useAssignment(
    assignmentId || ""
  );

  // Get existing submission
  const { data: submission, isLoading: submissionLoading } =
    useStudentSubmission(assignmentId || "", studentId);

  // Mutations
  const submitAssignment = useSubmitAssignment();
  const saveDraft = useSaveAssignmentDraft();
  const uploadFile = useUploadSubmissionFile();
  const deleteFile = useDeleteFile();

  const isLoading = studentLoading || assignmentLoading || submissionLoading;

  // Load existing submission content
  useState(() => {
    if (submission) {
      setTextContent(submission.text_content || "");
      setSubmissionNotes(submission.submission_notes || "");
    }
  });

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

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: assignment?.allowed_file_types?.reduce((acc, type) => {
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
    }, {} as Record<string, string[]>),
    disabled: !canSubmit(),
  });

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

  const handleSaveDraft = async () => {
    if (!studentId || !assignmentId) return;

    await saveDraft.mutateAsync({
      assignment_id: assignmentId,
      student_id: studentId,
      text_content: textContent,
      submission_notes: submissionNotes,
    });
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

      // Then upload any new files
      const submissionId =
        (result as { submission_id?: string })?.submission_id || submission?.id;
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
      navigate("/student/assignments");
    } catch (_error) {
      // Error already handled by mutation
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteExistingFile = async (
    fileId: string,
    storagePath: string
  ) => {
    await deleteFile.mutateAsync({
      fileId,
      fileType: "submission",
      storagePath,
    });
  };

  const removeUploadedFile = (index: number) => {
    setUploadedFiles((prev) => prev.filter((_, i) => i !== index));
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
          onClick={() => navigate("/student/assignments")}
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

  const isOverdue = isPast(new Date(assignment.due_date));
  const isClosed =
    assignment.close_date && isPast(new Date(assignment.close_date));

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Button variant="ghost" onClick={() => navigate("/student/assignments")}>
        <ArrowBackIcon sx={{ height: 16, width: 16, mr: 1 }} />
        Back to Assignments
      </Button>

      <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 3 }}>
        {/* Main Content */}
        <Box sx={{ gridColumn: { lg: 'span 2' } ,  display: 'flex', flexDirection: 'column', gap: 3 }}>
          {/* Assignment Details */}
          <Card>
            <CardHeader>
              <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                <div>
                  <CardTitle sx={{ fontSize: '1.25rem' }}>{assignment.title}</CardTitle>
                  <CardDescription sx={{ mt: 0.5 }}>
                    <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <MenuBookIcon sx={{ height: 16, width: 16 }} />
                      {assignment.course?.name} •{" "}
                      {assignment.class_section?.name}
                    </Box>
                  </CardDescription>
                </div>
                <Badge
                  variant={
                    submission?.status === "graded" ||
                    submission?.status === "returned"
                      ? "default"
                      : submission?.status === "submitted" ||
                        submission?.status === "late"
                      ? "secondary"
                      : isOverdue
                      ? "destructive"
                      : "outline"
                  }
                >
                  {submission?.status === "returned"
                    ? "Returned for Revision"
                    : submission?.status || "Not Started"}
                </Badge>
              </Box>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {assignment.description && (
                <div>
                  <Box component="h4" sx={{ fontWeight: 500, mb: 1 }}>Description</Box>
                  <Box component="p" sx={{ color: 'text.secondary', whiteSpace: 'pre-wrap' }}>
                    {assignment.description}
                  </Box>
                </div>
              )}

              {assignment.instructions && (
                <div>
                  <Box component="h4" sx={{ fontWeight: 500, mb: 1 }}>Instructions</Box>
                  <Box sx={{ bgcolor: 'action.hover', p: 2, borderRadius: '8px', whiteSpace: 'pre-wrap' }}>
                    {assignment.instructions}
                  </Box>
                </div>
              )}

              {/* Attached Files (from teacher) */}
              {assignment.files && assignment.files.length > 0 && (
                <div>
                  <Box component="h4" sx={{ fontWeight: 500, mb: 1 }}>Attached Resources</Box>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    {assignment.files.map((file) => (
                      <Box
                        key={file.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <InsertDriveFileIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                          <Box component="span" sx={{ fontSize: '0.875rem' }}>{file.file_name}</Box>
                          <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                            ({(file.file_size / 1024).toFixed(1)} KB)
                          </Box>
                        </Box>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            window.open(file.file_url || "", "_blank")
                          }
                        >
                          <DownloadIcon sx={{ height: 16, width: 16 }} />
                        </Button>
                      </Box>
                    ))}
                  </Box>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Submission Form */}
          {canSubmit() && (
            <Card>
              <CardHeader>
                <CardTitle sx={{ fontSize: '1.125rem' }}>Your Submission</CardTitle>
                <CardDescription>
                  {assignment.require_text_entry &&
                  assignment.require_file_upload
                    ? "Both text entry and file upload are required"
                    : assignment.require_text_entry
                    ? "Text entry is required"
                    : assignment.require_file_upload
                    ? "File upload is required"
                    : "Submit your work below"}
                </CardDescription>
              </CardHeader>
              <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                {/* Text Entry */}
                <div>
                  <Label htmlFor="textContent">
                    Your Answer{" "}
                    {assignment.require_text_entry && (
                      <Box component="span" sx={{ color: 'error.main' }}>*</Box>
                    )}
                  </Label>
                  <Textarea
                    id="textContent"
                    placeholder="Type your answer here..."
                    value={textContent}
                    onChange={(e) => setTextContent(e.target.value)}
                    sx={{ mt: 1, minHeight: '200px' }}
                  />
                </div>

                {/* File Upload */}
                <div>
                  <Label>
                    Attachments{" "}
                    {assignment.require_file_upload && (
                      <Box component="span" sx={{ color: 'error.main' }}>*</Box>
                    )}
                  </Label>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5, mb: 1 }}>
                    Allowed: {assignment.allowed_file_types?.join(", ")} • Max{" "}
                    {assignment.max_file_size_mb}MB per file • Up to{" "}
                    {assignment.max_files} files
                  </Box>

                  {/* Existing files */}
                  {submission?.files && submission.files.length > 0 && (
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mb: 2 }}>
                      {submission.files.map((file) => (
                        <Box
                          key={file.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <AttachFileIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                            <Box component="span" sx={{ fontSize: '0.875rem' }}>{file.file_name}</Box>
                          </Box>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                window.open(file.file_url || "", "_blank")
                              }
                            >
                              <DownloadIcon sx={{ height: 16, width: 16 }} />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              sx={{ color: 'error.main' }}
                              onClick={() =>
                                handleDeleteExistingFile(
                                  file.id,
                                  file.storage_path
                                )
                              }
                            >
                              <DeleteIcon sx={{ height: 16, width: 16 }} />
                            </Button>
                          </Box>
                        </Box>
                      ))}
                    </Box>
                  )}

                  {/* New files to upload */}
                  {uploadedFiles.length > 0 && (
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mb: 2 }}>
                      {uploadedFiles.map((file, index) => (
                        <Box
                          key={index} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <UploadIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
                            <Box component="span" sx={{ fontSize: '0.875rem' }}>{file.name}</Box>
                            <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                              ({(file.size / 1024).toFixed(1)} KB)
                            </Box>
                          </Box>
                          <Button
                            size="sm"
                            variant="ghost"
                            sx={{ color: 'error.main' }}
                            onClick={() => removeUploadedFile(index)}
                          >
                            <CloseIcon sx={{ height: 16, width: 16 }} />
                          </Button>
                        </Box>
                      ))}
                    </Box>
                  )}

                  {/* Dropzone */}
                  <div
                    {...getRootProps()}
                    className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
                      isDragActive
                        ? "border-primary bg-primary/5"
                        : "border-muted-foreground/25 hover:border-primary/50"
                    }`}
                  >
                    <input {...getInputProps()} />
                    <UploadIcon sx={{ height: 32, width: 32, mx: 'auto', mb: 1, color: 'text.secondary' }} />
                    {isDragActive ? (
                      <Box component="p" sx={{ color: 'primary.main' }}>Drop files here...</Box>
                    ) : (
                      <Box component="p" sx={{ color: 'text.secondary' }}>
                        Drag & drop files here, or click to select
                      </Box>
                    )}
                  </div>
                </div>

                {/* Submission Notes */}
                <div>
                  <Label htmlFor="notes">Comments for Teacher (optional)</Label>
                  <Textarea
                    id="notes"
                    placeholder="Any notes or comments about your submission..."
                    value={submissionNotes}
                    onChange={(e) => setSubmissionNotes(e.target.value)}
                    sx={{ mt: 1 }}
                    rows={3}
                  />
                </div>

                {/* Action Buttons */}
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
                  <Button
                    variant="outline"
                    onClick={handleSaveDraft}
                    disabled={saveDraft.isPending}
                  >
                    <SaveIcon sx={{ height: 16, width: 16, mr: 1 }} />
                    {saveDraft.isPending ? "Saving..." : "Save Draft"}
                  </Button>
                  <Button onClick={() => setShowSubmitDialog(true)}>
                    <SendIcon sx={{ height: 16, width: 16, mr: 1 }} />
                    Submit Assignment
                  </Button>
                </Box>
              </CardContent>
            </Card>
          )}

          {/* Already Submitted View */}
          {submission &&
            (submission.status === "submitted" ||
              submission.status === "late") && (
              <Card>
                <CardHeader>
                  <CardTitle sx={{ fontSize: '1.125rem', display: 'flex', alignItems: 'center', gap: 1 }}>
                    <CheckCircleIcon sx={{ height: 20, width: 20, color: 'success.main' }} />
                    Submitted Successfully
                  </CardTitle>
                  <CardDescription>
                    Submitted on{" "}
                    {submission.submitted_at
                      ? format(
                          new Date(submission.submitted_at),
                          "MMM d, yyyy 'at' h:mm a"
                        )
                      : "Unknown"}
                    {submission.is_late && " (Late)"}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {submission.text_content && (
                    <Box sx={{ mb: 2 }}>
                      <Box component="h4" sx={{ fontWeight: 500, mb: 1 }}>Your Answer</Box>
                      <Box sx={{ bgcolor: 'action.hover', p: 2, borderRadius: '8px', whiteSpace: 'pre-wrap' }}>
                        {submission.text_content}
                      </Box>
                    </Box>
                  )}
                  {submission.files && submission.files.length > 0 && (
                    <div>
                      <Box component="h4" sx={{ fontWeight: 500, mb: 1 }}>Submitted Files</Box>
                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        {submission.files.map((file) => (
                          <Box
                            key={file.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              <InsertDriveFileIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                              <Box component="span" sx={{ fontSize: '0.875rem' }}>{file.file_name}</Box>
                            </Box>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                window.open(file.file_url || "", "_blank")
                              }
                            >
                              <DownloadIcon sx={{ height: 16, width: 16 }} />
                            </Button>
                          </Box>
                        ))}
                      </Box>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

          {/* Graded/Returned Feedback */}
          {submission &&
            (submission.status === "graded" ||
              submission.status === "returned") && (
              <Card className="border-green-200">
                <CardHeader className="rounded-t-lg" sx={{ bgcolor: 'success.light' }}>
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
                      <Box sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'green.600' }}>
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
                      <Box sx={{ bgcolor: 'action.hover', p: 2, borderRadius: '8px', whiteSpace: 'pre-wrap' }}>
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
            )}

          {/* Cannot Submit Message */}
          {!canSubmit() && !submission && (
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
          )}
        </Box>

        {/* Sidebar */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {/* Due Date Card */}
          <Card>
            <CardHeader sx={{ pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, display: 'flex', alignItems: 'center', gap: 1 }}>
                <CalendarTodayIcon sx={{ height: 16, width: 16 }} />
                Due Date
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Box component="p" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>
                {format(new Date(assignment.due_date), "MMM d, yyyy")}
              </Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                {format(new Date(assignment.due_date), "h:mm a")}
              </Box>
              {isOverdue ? (
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main', mt: 1 }}>
                  Overdue by{" "}
                  {formatDistanceToNow(new Date(assignment.due_date))}
                </Box>
              ) : (
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 1 }}>
                  {formatDistanceToNow(new Date(assignment.due_date))} remaining
                </Box>
              )}
            </CardContent>
          </Card>

          {/* Points Card */}
          <Card>
            <CardHeader sx={{ pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, display: 'flex', alignItems: 'center', gap: 1 }}>
                <EmojiEventsIcon sx={{ height: 16, width: 16 }} />
                Points
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{assignment.total_points}</Box>
              {assignment.passing_points && (
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Passing: {assignment.passing_points} points
                </Box>
              )}
            </CardContent>
          </Card>

          {/* Assignment Info */}
          <Card>
            <CardHeader sx={{ pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Details</CardTitle>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem' }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Box component="span" sx={{ color: 'text.secondary' }}>Type</Box>
                <Box component="span" sx={{ textTransform: 'capitalize' }}>{assignment.assignment_type}</Box>
              </Box>
              <Separator />
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Box component="span" sx={{ color: 'text.secondary' }}>Late Submissions</Box>
                <span>
                  {assignment.allow_late_submission ? "Allowed" : "Not Allowed"}
                </span>
              </Box>
              {assignment.allow_late_submission && (
                <>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Box component="span" sx={{ color: 'text.secondary' }}>Late Penalty</Box>
                    <span>{assignment.late_penalty_percent || 0}%</span>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Box component="span" sx={{ color: 'text.secondary' }}>Max Late Days</Box>
                    <span>{assignment.max_late_days || "Unlimited"}</span>
                  </Box>
                </>
              )}
              <Separator />
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Box component="span" sx={{ color: 'text.secondary' }}>Resubmission</Box>
                <span>
                  {assignment.allow_resubmission ? "Allowed" : "Not Allowed"}
                </span>
              </Box>
              {assignment.created_by_profile && (
                <>
                  <Separator />
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Box component="span" sx={{ color: 'text.secondary' }}>Assigned By</Box>
                    <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <PersonIcon sx={{ height: 12, width: 12 }} />
                      {assignment.created_by_profile.full_name}
                    </Box>
                  </Box>
                </>
              )}
            </CardContent>
          </Card>
        </Box>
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
            <Button onClick={handleSubmit} disabled={isSubmitting}>
              {isSubmitting ? "Submitting..." : "Submit Now"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
