import Box from "@mui/material/Box";
import DescriptionIcon from "@mui/icons-material/Description";
import UploadIcon from "@mui/icons-material/Upload";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatFileSize } from "./MaterialsList.helpers";

interface Course {
  id: string;
  name: string;
  code: string;
}

interface MaterialUploadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  courses: Course[] | undefined;
  selectedCourse: string;
  setSelectedCourse: (course: string) => void;
  fileDescription: string;
  setFileDescription: (desc: string) => void;
  uploadedFile: File | null;
  getRootProps: () => Record<string, unknown>;
  getInputProps: () => Record<string, unknown>;
  isDragActive: boolean;
  onUpload: () => void;
  isPending: boolean;
}

export function MaterialUploadDialog({
  open,
  onOpenChange,
  courses,
  selectedCourse,
  setSelectedCourse,
  fileDescription,
  setFileDescription,
  uploadedFile,
  getRootProps,
  getInputProps,
  isDragActive,
  onUpload,
  isPending,
}: MaterialUploadDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Upload Course Material</DialogTitle>
          <DialogDescription>
            Share resources with your students
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="course">Course *</Label>
            <Select value={selectedCourse} onValueChange={setSelectedCourse}>
              <SelectTrigger>
                <SelectValue placeholder="Select a course" />
              </SelectTrigger>
              <SelectContent>
                {courses?.map((course) => (
                  <SelectItem key={course.id} value={course.id}>
                    {course.name} ({course.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>File *</Label>
            <div
              {...getRootProps()}
              className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors ${isDragActive
                  ? "border-primary bg-primary/5"
                  : "border-muted-foreground/25 hover:border-primary/50"
                }`}
            >
              <input {...getInputProps()} />
              {uploadedFile ? (
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1 }}>
                  <DescriptionIcon sx={{ height: 20, width: 20, color: "primary.main" }} />
                  <Box component="span" sx={{ fontSize: '0.875rem' }}>{uploadedFile.name}</Box>
                  <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                    ({formatFileSize(uploadedFile.size)})
                  </Box>
                </Box>
              ) : (
                <>
                  <UploadIcon sx={{ height: 32, width: 32, color: "text.secondary" }} />
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    {isDragActive
                      ? "Drop file here..."
                      : "Drag & drop a file, or click to select"}
                  </Box>
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                    Max 50MB - PDF, DOC, PPT, images, videos
                  </Box>
                </>
              )}
            </div>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="description">Description (optional)</Label>
            <Textarea
              id="description"
              placeholder="Brief description of this material..."
              value={fileDescription}
              onChange={(e) => setFileDescription(e.target.value)}
              rows={2}
            />
          </Box>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={onUpload}
            disabled={!uploadedFile || !selectedCourse || isPending}
          >
            {isPending ? "Uploading..." : "Upload"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
