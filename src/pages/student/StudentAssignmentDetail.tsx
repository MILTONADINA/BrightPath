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
import { supabase } from "@/integrations/supabase/client";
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
      const { data, error } = await supabase
        .from("students")
        .select("id")
        .eq("profile_id", profile.id)
        .maybeSingle();
      if (error) throw error;
      return data;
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
    } catch (error) {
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
          onClick={() => navigate("/student/assignments")}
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

  const isOverdue = isPast(new Date(assignment.due_date));
  const isClosed =
    assignment.close_date && isPast(new Date(assignment.close_date));

  return (
    <div className="space-y-6">
      <Button variant="ghost" onClick={() => navigate("/student/assignments")}>
        <ArrowBackIcon className="h-4 w-4 mr-2" />
        Back to Assignments
      </Button>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Assignment Details */}
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div>
                  <CardTitle className="text-xl">{assignment.title}</CardTitle>
                  <CardDescription className="mt-1">
                    <span className="flex items-center gap-2">
                      <MenuBookIcon className="h-4 w-4" />
                      {assignment.course?.name} •{" "}
                      {assignment.class_section?.name}
                    </span>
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
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {assignment.description && (
                <div>
                  <h4 className="font-medium mb-2">Description</h4>
                  <p className="text-muted-foreground whitespace-pre-wrap">
                    {assignment.description}
                  </p>
                </div>
              )}

              {assignment.instructions && (
                <div>
                  <h4 className="font-medium mb-2">Instructions</h4>
                  <div className="bg-muted p-4 rounded-lg whitespace-pre-wrap">
                    {assignment.instructions}
                  </div>
                </div>
              )}

              {/* Attached Files (from teacher) */}
              {assignment.files && assignment.files.length > 0 && (
                <div>
                  <h4 className="font-medium mb-2">Attached Resources</h4>
                  <div className="space-y-2">
                    {assignment.files.map((file) => (
                      <div
                        key={file.id}
                        className="flex items-center justify-between p-3 border rounded-lg"
                      >
                        <div className="flex items-center gap-2">
                          <InsertDriveFileIcon className="h-4 w-4 text-muted-foreground" />
                          <span className="text-sm">{file.file_name}</span>
                          <span className="text-xs text-muted-foreground">
                            ({(file.file_size / 1024).toFixed(1)} KB)
                          </span>
                        </div>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            window.open(file.file_url || "", "_blank")
                          }
                        >
                          <DownloadIcon className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Submission Form */}
          {canSubmit() && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Your Submission</CardTitle>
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
              <CardContent className="space-y-6">
                {/* Text Entry */}
                <div>
                  <Label htmlFor="textContent">
                    Your Answer{" "}
                    {assignment.require_text_entry && (
                      <span className="text-destructive">*</span>
                    )}
                  </Label>
                  <Textarea
                    id="textContent"
                    placeholder="Type your answer here..."
                    value={textContent}
                    onChange={(e) => setTextContent(e.target.value)}
                    className="mt-2 min-h-[200px]"
                  />
                </div>

                {/* File Upload */}
                <div>
                  <Label>
                    Attachments{" "}
                    {assignment.require_file_upload && (
                      <span className="text-destructive">*</span>
                    )}
                  </Label>
                  <p className="text-sm text-muted-foreground mt-1 mb-2">
                    Allowed: {assignment.allowed_file_types?.join(", ")} • Max{" "}
                    {assignment.max_file_size_mb}MB per file • Up to{" "}
                    {assignment.max_files} files
                  </p>

                  {/* Existing files */}
                  {submission?.files && submission.files.length > 0 && (
                    <div className="space-y-2 mb-4">
                      {submission.files.map((file) => (
                        <div
                          key={file.id}
                          className="flex items-center justify-between p-3 border rounded-lg bg-muted/50"
                        >
                          <div className="flex items-center gap-2">
                            <AttachFileIcon className="h-4 w-4 text-muted-foreground" />
                            <span className="text-sm">{file.file_name}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                window.open(file.file_url || "", "_blank")
                              }
                            >
                              <DownloadIcon className="h-4 w-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-destructive"
                              onClick={() =>
                                handleDeleteExistingFile(
                                  file.id,
                                  file.storage_path
                                )
                              }
                            >
                              <DeleteIcon className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* New files to upload */}
                  {uploadedFiles.length > 0 && (
                    <div className="space-y-2 mb-4">
                      {uploadedFiles.map((file, index) => (
                        <div
                          key={index}
                          className="flex items-center justify-between p-3 border rounded-lg border-primary/50"
                        >
                          <div className="flex items-center gap-2">
                            <UploadIcon className="h-4 w-4 text-primary" />
                            <span className="text-sm">{file.name}</span>
                            <span className="text-xs text-muted-foreground">
                              ({(file.size / 1024).toFixed(1)} KB)
                            </span>
                          </div>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-destructive"
                            onClick={() => removeUploadedFile(index)}
                          >
                            <CloseIcon className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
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
                    <UploadIcon className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                    {isDragActive ? (
                      <p className="text-primary">Drop files here...</p>
                    ) : (
                      <p className="text-muted-foreground">
                        Drag & drop files here, or click to select
                      </p>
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
                    className="mt-2"
                    rows={3}
                  />
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap gap-3">
                  <Button
                    variant="outline"
                    onClick={handleSaveDraft}
                    disabled={saveDraft.isPending}
                  >
                    <SaveIcon className="h-4 w-4 mr-2" />
                    {saveDraft.isPending ? "Saving..." : "Save Draft"}
                  </Button>
                  <Button onClick={() => setShowSubmitDialog(true)}>
                    <SendIcon className="h-4 w-4 mr-2" />
                    Submit Assignment
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Already Submitted View */}
          {submission &&
            (submission.status === "submitted" ||
              submission.status === "late") && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <CheckCircleIcon className="h-5 w-5 text-green-500" />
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
                    <div className="mb-4">
                      <h4 className="font-medium mb-2">Your Answer</h4>
                      <div className="bg-muted p-4 rounded-lg whitespace-pre-wrap">
                        {submission.text_content}
                      </div>
                    </div>
                  )}
                  {submission.files && submission.files.length > 0 && (
                    <div>
                      <h4 className="font-medium mb-2">Submitted Files</h4>
                      <div className="space-y-2">
                        {submission.files.map((file) => (
                          <div
                            key={file.id}
                            className="flex items-center justify-between p-3 border rounded-lg"
                          >
                            <div className="flex items-center gap-2">
                              <InsertDriveFileIcon className="h-4 w-4 text-muted-foreground" />
                              <span className="text-sm">{file.file_name}</span>
                            </div>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                window.open(file.file_url || "", "_blank")
                              }
                            >
                              <DownloadIcon className="h-4 w-4" />
                            </Button>
                          </div>
                        ))}
                      </div>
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
                <CardHeader className="bg-green-50 rounded-t-lg">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <EmojiEventsIcon className="h-5 w-5 text-green-600" />
                    {submission.status === "graded"
                      ? "Graded"
                      : "Returned for Revision"}
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-4 space-y-4">
                  {submission.score !== null && (
                    <div className="flex items-center gap-4">
                      <div className="text-3xl font-bold text-green-600">
                        {submission.score}/{assignment.total_points}
                      </div>
                      {submission.grade && (
                        <Badge variant="outline" className="text-lg px-3 py-1">
                          {submission.grade}
                        </Badge>
                      )}
                    </div>
                  )}
                  {submission.feedback && (
                    <div>
                      <h4 className="font-medium mb-2 flex items-center gap-2">
                        <ChatIcon className="h-4 w-4" />
                        Teacher Feedback
                      </h4>
                      <div className="bg-muted p-4 rounded-lg whitespace-pre-wrap">
                        {submission.feedback}
                      </div>
                    </div>
                  )}
                  {submission.status === "returned" &&
                    assignment.allow_resubmission && (
                      <Alert>
                        <ErrorIcon className="h-4 w-4" />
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
              <ErrorIcon className="h-4 w-4" />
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
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Due Date Card */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <CalendarTodayIcon className="h-4 w-4" />
                Due Date
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-lg font-semibold">
                {format(new Date(assignment.due_date), "MMM d, yyyy")}
              </p>
              <p className="text-sm text-muted-foreground">
                {format(new Date(assignment.due_date), "h:mm a")}
              </p>
              {isOverdue ? (
                <p className="text-sm text-destructive mt-2">
                  Overdue by{" "}
                  {formatDistanceToNow(new Date(assignment.due_date))}
                </p>
              ) : (
                <p className="text-sm text-muted-foreground mt-2">
                  {formatDistanceToNow(new Date(assignment.due_date))} remaining
                </p>
              )}
            </CardContent>
          </Card>

          {/* Points Card */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <EmojiEventsIcon className="h-4 w-4" />
                Points
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{assignment.total_points}</p>
              {assignment.passing_points && (
                <p className="text-sm text-muted-foreground">
                  Passing: {assignment.passing_points} points
                </p>
              )}
            </CardContent>
          </Card>

          {/* Assignment Info */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Type</span>
                <span className="capitalize">{assignment.assignment_type}</span>
              </div>
              <Separator />
              <div className="flex justify-between">
                <span className="text-muted-foreground">Late Submissions</span>
                <span>
                  {assignment.allow_late_submission ? "Allowed" : "Not Allowed"}
                </span>
              </div>
              {assignment.allow_late_submission && (
                <>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Late Penalty</span>
                    <span>{assignment.late_penalty_percent || 0}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Max Late Days</span>
                    <span>{assignment.max_late_days || "Unlimited"}</span>
                  </div>
                </>
              )}
              <Separator />
              <div className="flex justify-between">
                <span className="text-muted-foreground">Resubmission</span>
                <span>
                  {assignment.allow_resubmission ? "Allowed" : "Not Allowed"}
                </span>
              </div>
              {assignment.created_by_profile && (
                <>
                  <Separator />
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Assigned By</span>
                    <span className="flex items-center gap-1">
                      <PersonIcon className="h-3 w-3" />
                      {assignment.created_by_profile.full_name}
                    </span>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Submit Confirmation Dialog */}
      <Dialog open={showSubmitDialog} onOpenChange={setShowSubmitDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Submit Assignment</DialogTitle>
            <DialogDescription>
              Are you sure you want to submit this assignment?
              {!assignment.allow_resubmission && (
                <span className="block mt-2 text-destructive">
                  Note: Resubmissions are not allowed for this assignment.
                </span>
              )}
            </DialogDescription>
          </DialogHeader>
          {isOverdue && (
            <Alert variant="destructive">
              <ErrorIcon className="h-4 w-4" />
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
    </div>
  );
}
