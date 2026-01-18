import { UseFormReturn } from "react-hook-form";
import CloseIcon from "@mui/icons-material/Close";
import DeleteIcon from "@mui/icons-material/Delete";
import DownloadIcon from "@mui/icons-material/Download";
import UploadIcon from "@mui/icons-material/Upload";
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
import { IconButton } from "@mui/material";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { DropzoneState } from "react-dropzone";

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
        <CardContent className="pt-6">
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
        <CardContent className="space-y-4">
          {/* Existing files (edit mode) */}
          {isEditMode &&
            existingFiles &&
            existingFiles.length > 0 && (
              <div className="space-y-2">
                <Label>Existing Files</Label>
                {existingFiles.map((file) => (
                  <div
                    key={file.id}
                    className="flex items-center justify-between p-3 border rounded-lg"
                  >
                    <div className="flex items-center gap-2">
                      <FileIcon className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm">{file.file_name}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <IconButton
                        size="small"
                        onClick={() =>
                          window.open(file.file_url || "", "_blank")
                        }
                        aria-label={`Download ${file.file_name}`}
                      >
                        <DownloadIcon className="h-4 w-4" />
                      </IconButton>
                      <IconButton
                        size="small"
                        className="text-destructive"
                        onClick={() =>
                          handleDeleteExistingFile(
                            file.id,
                            file.storage_path
                          )
                        }
                        aria-label={`Delete ${file.file_name}`}
                      >
                        <DeleteIcon className="h-4 w-4" />
                      </IconButton>
                    </div>
                  </div>
                ))}
              </div>
            )}

          {/* New files to upload */}
          {uploadedFiles.length > 0 && (
            <div className="space-y-2">
              <Label>New Files</Label>
              {uploadedFiles.map((file, index) => (
                <div
                  key={`${file.name}-${file.size}`}
                  className="flex items-center justify-between p-3 border rounded-lg border-primary/50"
                >
                  <div className="flex items-center gap-2">
                    <UploadIcon className="h-4 w-4 text-primary" />
                    <span className="text-sm">{file.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                      {((file.size as any) / 1024).toFixed(1)} KB
                    </span>
                  </div>
                  <IconButton
                    size="small"
                    className="text-destructive"
                    onClick={() => removeUploadedFile(index)}
                    aria-label={`Remove ${file.name}`}
                  >
                    <CloseIcon className="h-4 w-4" />
                  </IconButton>
                </div>
              ))}
            </div>
          )}

          {/* Dropzone */}
          <div
            {...getRootProps()}
            className={cn(
              "border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors",
              isDragActive
                ? "border-primary bg-primary/5"
                : "border-muted-foreground/25 hover:border-primary/50"
            )}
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
            <p className="text-xs text-muted-foreground mt-2">
              PDF, Word, Images (max 10MB each)
            </p>
          </div>
        </CardContent>
      </Card>
    </>
  );
}
