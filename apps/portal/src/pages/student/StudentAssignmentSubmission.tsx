import AttachFileIcon from "@mui/icons-material/AttachFile";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CloseIcon from "@mui/icons-material/Close";
import DeleteIcon from "@mui/icons-material/Delete";
import DownloadIcon from "@mui/icons-material/Download";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import SaveIcon from "@mui/icons-material/Save";
import SendIcon from "@mui/icons-material/Send";
import UploadIcon from "@mui/icons-material/Upload";
import { format } from "date-fns";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import Box from "@mui/material/Box";
import type {
  DropzoneRootProps,
  DropzoneInputProps,
} from "react-dropzone";
import type {
  StudentAssignmentView,
  StudentSubmissionFile,
  StudentSubmissionView,
} from "./types";

interface StudentAssignmentSubmissionProps {
  assignment: StudentAssignmentView;
  submission: StudentSubmissionView | null;
  canSubmit: boolean;
  textContent: string;
  setTextContent: (value: string) => void;
  submissionNotes: string;
  setSubmissionNotes: (value: string) => void;
  uploadedFiles: File[];
  removeUploadedFile: (index: number) => void;
  handleDeleteExistingFile: (fileId: string, storagePath: string) => void;
  handleSaveDraft: () => void;
  saveDraftPending: boolean;
  setShowSubmitDialog: (value: boolean) => void;
  dropzone: {
    getRootProps: () => DropzoneRootProps;
    getInputProps: () => DropzoneInputProps;
    isDragActive: boolean;
  };
}

export function StudentAssignmentSubmission({
  assignment,
  submission,
  canSubmit,
  textContent,
  setTextContent,
  submissionNotes,
  setSubmissionNotes,
  uploadedFiles,
  removeUploadedFile,
  handleDeleteExistingFile,
  handleSaveDraft,
  saveDraftPending,
  setShowSubmitDialog,
  dropzone,
}: StudentAssignmentSubmissionProps) {
  const { getRootProps, getInputProps, isDragActive } = dropzone;

  // Submission form (editable)
  if (canSubmit) {
    return (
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
                {submission.files.map((file: StudentSubmissionFile) => (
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
              disabled={saveDraftPending}
            >
              <SaveIcon sx={{ height: 16, width: 16, mr: 1 }} />
              {saveDraftPending ? "Saving..." : "Save Draft"}
            </Button>
            <Button onClick={() => setShowSubmitDialog(true)}>
              <SendIcon sx={{ height: 16, width: 16, mr: 1 }} />
              Submit Assignment
            </Button>
          </Box>
        </CardContent>
      </Card>
    );
  }

  // Already submitted (read-only) view
  if (
    submission &&
    (submission.status === "submitted" || submission.status === "late")
  ) {
    return (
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
                {submission.files.map((file: StudentSubmissionFile) => (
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
    );
  }

  return null;
}
