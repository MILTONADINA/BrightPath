import { UseFormReturn } from "react-hook-form";
import CloseIcon from "@mui/icons-material/Close";
import DeleteIcon from "@mui/icons-material/Delete";
import DownloadIcon from "@mui/icons-material/Download";
import UploadIcon from "@mui/icons-material/Upload";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import { AssignmentFormData } from "./types";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Box, IconButton } from "@mui/material";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

import { DropzoneState } from "react-dropzone";
import { openSafeUrl } from '@/lib/safe-url';

interface FileAttachment {
  id: string;
  file_name: string;
  file_url?: string;
  storage_path: string;
}

interface AssignmentInstructionsProps {
  form: UseFormReturn<AssignmentFormData>;
  isEditMode: boolean;
  existingFiles?: FileAttachment[];
  uploadedFiles: File[];
  removeUploadedFile: (index: number) => void;
  handleDeleteExistingFile: (id: string, path: string) => void;
  dropzoneProps: DropzoneState;
}

export function AssignmentInstructions({
  form,
  isEditMode,
  existingFiles,
  uploadedFiles,
  removeUploadedFile,
  handleDeleteExistingFile,
  dropzoneProps,
}: AssignmentInstructionsProps) {
  const { getRootProps, getInputProps, isDragActive } = dropzoneProps;

  return (
    <>
      <Card>
        <CardContent sx={{ pt: 3 }}>
          <FormField
            control={form.control}
            name="instructions"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Instructions</FormLabel>
                <FormControl>
                  <Textarea
                    placeholder="Detailed instructions for students..."
                    {...field}
                    rows={5}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </CardContent>
      </Card>

      {/* File Attachments */}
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
            existingFiles &&
            existingFiles.length > 0 && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Existing Files</Label>
                {existingFiles.map((file) => (
                  <Box
                    key={file.id}
                    sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2 }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <InsertDriveFileIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                      <Box component="span" sx={{ fontSize: '0.875rem' }}>{file.file_name}</Box>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <IconButton
                        size="small"
                        onClick={() =>
                          openSafeUrl(file.file_url || "")
                        }
                        aria-label={`Download ${file.file_name}`}
                      >
                        <DownloadIcon sx={{ height: 16, width: 16 }} />
                      </IconButton>
                      <IconButton
                        size="small"
                        sx={{ color: 'error.main' }}
                        onClick={() =>
                          handleDeleteExistingFile(
                            file.id,
                            file.storage_path
                          )
                        }
                        aria-label={`Delete ${file.file_name}`}
                      >
                        <DeleteIcon sx={{ height: 16, width: 16 }} />
                      </IconButton>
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
                  key={`${file.name}-${file.size}`}
                  sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'primary.light', borderRadius: 2 }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <UploadIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
                    <Box component="span" sx={{ fontSize: '0.875rem' }}>{file.name}</Box>
                    <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                      {(file.size / 1024).toFixed(1)} KB
                    </Box>
                  </Box>
                  <IconButton
                    size="small"
                    sx={{ color: 'error.main' }}
                    onClick={() => removeUploadedFile(index)}
                    aria-label={`Remove ${file.name}`}
                  >
                    <CloseIcon sx={{ height: 16, width: 16 }} />
                  </IconButton>
                </Box>
              ))}
            </Box>
          )}

          {/* Dropzone */}
          <Box
            {...getRootProps()}
            sx={{
              border: 2,
              borderStyle: 'dashed',
              borderRadius: 2,
              p: 4,
              textAlign: 'center',
              cursor: 'pointer',
              transition: 'border-color 150ms',
              borderColor: isDragActive ? 'primary.main' : 'text.disabled',
              bgcolor: isDragActive ? 'primary.light' : 'transparent',
              opacity: isDragActive ? 0.9 : 1,
              '&:hover': { borderColor: 'primary.light' },
            }}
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
              PDF, Word, Images (max 10MB each)
            </Box>
          </Box>
        </CardContent>
      </Card>
    </>
  );
}
