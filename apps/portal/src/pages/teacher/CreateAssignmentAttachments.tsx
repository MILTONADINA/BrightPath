/**
 * CreateAssignmentAttachments — file attachments card
 * Extracted from CreateAssignment page component
 */

import DownloadIcon from "@mui/icons-material/Download";
import DeleteIcon from "@mui/icons-material/Delete";
import UploadIcon from "@mui/icons-material/Upload";
import CloseIcon from "@mui/icons-material/Close";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import Box from "@mui/material/Box";
import type { AssignmentFile } from "@/types/evidence-file";

interface CreateAssignmentAttachmentsProps {
  isEditMode: boolean;
  /** GET /assignments/:id attachments (INV-STORAGE-006 read views). */
  existingAssignment: { files?: AssignmentFile[] } | null | undefined;
  uploadedFiles: File[];
  getRootProps: () => Record<string, unknown>;
  getInputProps: () => Record<string, unknown>;
  isDragActive: boolean;
  removeUploadedFile: (index: number) => void;
  /** Deletes the attachment row by its id; the backend owns the bytes. */
  handleDeleteExistingFile: (attachmentId: string) => Promise<void>;
}

export function CreateAssignmentAttachments({
  isEditMode,
  existingAssignment,
  uploadedFiles,
  getRootProps,
  getInputProps,
  isDragActive,
  removeUploadedFile,
  handleDeleteExistingFile,
}: CreateAssignmentAttachmentsProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Attachments</CardTitle>
        <CardDescription>
          Add reference materials, worksheets, or resources
        </CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {/* Existing files (edit mode) */}
        {isEditMode &&
          existingAssignment?.files &&
          existingAssignment.files.length > 0 && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Existing Files</Label>
              {existingAssignment.files.map((file, index) => (
                <Box
                  key={file.id ?? file.fileId ?? index} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <InsertDriveFileIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                    <Box component="span" sx={{ fontSize: '0.875rem' }}>{file.name}</Box>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    {/* url is a short-lived capability, null while the file may not be served. */}
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      aria-label={`Download ${file.name}`}
                      disabled={!file.url}
                      onClick={() => {
                        if (file.url) window.open(file.url, "_blank", "noopener,noreferrer");
                      }}
                    >
                      <DownloadIcon sx={{ height: 16, width: 16 }} />
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      aria-label={`Delete ${file.name}`}
                      sx={{ color: 'error.main' }}
                      disabled={!file.id}
                      onClick={() => {
                        if (file.id) void handleDeleteExistingFile(file.id);
                      }}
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
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>New Files</Label>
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
                  type="button"
                  size="sm"
                  variant="ghost"
                  aria-label={`Remove ${file.name}`}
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
        >
          <input {...getInputProps()} />
          <UploadIcon sx={{ height: 32, width: 32, mx: 'auto', mb: 1, color: 'text.secondary' }} />
          {isDragActive ? (
            <Box component="p" sx={{ color: 'primary.main' }}>Drop files here...</Box>
          ) : (
            <Box component="p" sx={{ color: 'text.secondary' }}>
              Drag &amp; drop files here, or click to select
            </Box>
          )}
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 1 }}>
            PDF, Word, Excel, PowerPoint or images (max 10MB each)
          </Box>
        </div>
      </CardContent>
    </Card>
  );
}
