import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import UploadIcon from "@mui/icons-material/Upload";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { useUploadCourseMaterial } from "@/hooks/useCourseMaterials";
import { useClassSections, useCourses } from "@/hooks/useAcademicData";
import { toast } from "sonner";
import { Box } from "@mui/material";
import { ErrorState } from "@/components/shared/ErrorState";
import {
  MATERIAL_TYPE_KEYS,
  MATERIAL_TYPE_LABELS,
  isMaterialTypeKey,
  type MaterialTypeKey,
} from "./courseMaterialView";

interface UploadMaterialDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function UploadMaterialDialog({ open, onOpenChange }: UploadMaterialDialogProps) {
  const uploadMutation = useUploadCourseMaterial();
  const classesQuery = useClassSections();
  const coursesQuery = useCourses();
  const { data: classes } = classesQuery;
  const { data: courses } = coursesQuery;
  const lookupsLoading = classesQuery.isLoading || coursesQuery.isLoading;
  const lookupError = classesQuery.error ?? coursesQuery.error;

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    category: "document" as MaterialTypeKey,
    course_id: "",
    class_id: "",
    is_published: false,
  });
  const [file, setFile] = useState<File | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      // Validate file size (20MB)
      if (selectedFile.size > 20 * 1024 * 1024) {
        toast.error("File size must be less than 20MB");
        return;
      }
      setFile(selectedFile);
      // Auto-fill title from filename if empty
      if (!formData.title) {
        setFormData(prev => ({ ...prev, title: selectedFile.name.replace(/\.[^/.]+$/, "") }));
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (!file) {
        toast.error("Please select a file to upload");
        return;
      }
      if (!formData.class_id) {
        toast.error("Please select a class");
        return;
      }
      await uploadMutation.mutateAsync({
        file,
        metadata: {
          title: formData.title,
          description: formData.description || null,
          category: formData.category,
          course_id: formData.course_id || null,
          class_id: formData.class_id,
          is_published: formData.is_published,
        },
      });
      // Reset form
      setFormData({
        title: "",
        description: "",
        category: "document",
        course_id: "",
        class_id: "",
        is_published: false,
      });
      setFile(null);
      onOpenChange(false);
    } catch {
      // useUploadCourseMaterial onError already toasts the failure
    }
  };

  const getFileIcon = (fileName: string) => {
    const ext = fileName.split(".").pop()?.toLowerCase();
    const icons: Record<string, string> = {
      pdf: "📄",
      doc: "📝",
      docx: "📝",
      ppt: "📊",
      pptx: "📊",
      xls: "📊",
      xlsx: "📊",
      txt: "📃",
      jpg: "🖼️",
      jpeg: "🖼️",
      png: "🖼️",
      gif: "🖼️",
    };
    return icons[ext || ""] || "📎";
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: { sm: '600px' } }}>
        <DialogHeader>
          <DialogTitle>Upload Course Material</DialogTitle>
          <DialogDescription>
            Upload documents, media, or other learning materials for students
          </DialogDescription>
        </DialogHeader>

        <Box component="form" onSubmit={(e) => { void handleSubmit(e); /* handleSubmit swallows the rejection; useUploadCourseMaterial onError toasts it */ }} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="file">File *</Label>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <Input
                id="file"
                type="file"
                onChange={handleFileChange}
                accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.jpg,.jpeg,.png,.gif"
                sx={{ cursor: 'pointer' }}
              />
              {file && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                  <Box component="span">{getFileIcon(file.name)}</Box>
                  <Box component="span">{(file.size / 1024 / 1024).toFixed(2)} MB</Box>
                </Box>
              )}
            </Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
              Max 20MB. Supported: PDF, Word, PowerPoint, Excel, Images, Text
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="title">Title *</Label>
            <Input
              id="title"
              value={formData.title}
              onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
              placeholder="e.g., Chapter 3 - Cell Biology Notes"
              required
            />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
              placeholder="Brief description of the material..."
              rows={3}
            />
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
            {/* Category */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Category *</Label>
              <Select
                value={formData.category}
                onValueChange={(value) => {
                  if (isMaterialTypeKey(value)) {
                    setFormData((prev) => ({ ...prev, category: value }));
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MATERIAL_TYPE_KEYS.map((type) => (
                    <SelectItem key={type} value={type}>{MATERIAL_TYPE_LABELS[type]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>

            {/* Class */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Class *</Label>
              <Select
                value={formData.class_id}
                onValueChange={(value) => setFormData(prev => ({ ...prev, class_id: value }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select class" />
                </SelectTrigger>
                <SelectContent>
                  {!lookupsLoading && !lookupError && classes?.length === 0 && (
                    <SelectItem value="unavailable" disabled>No classes configured</SelectItem>
                  )}
                  {Array.isArray(classes) && classes.map((cls) => (
                    <SelectItem key={cls.id} value={cls.id}>
                      {cls.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
            {/* Course */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Subject (Optional)</Label>
              <Select
                value={formData.course_id}
                onValueChange={(value) => setFormData(prev => ({ ...prev, course_id: value }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select subject" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">None</SelectItem>
                  {!lookupsLoading && !lookupError && courses?.length === 0 && (
                    <SelectItem value="unavailable" disabled>No subjects configured</SelectItem>
                  )}
                  {Array.isArray(courses) && courses.map((course) => (
                    <SelectItem key={course.id} value={course.id}>
                      {course.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'end', color: 'text.secondary', fontSize: '0.875rem' }}>
              Materials are assigned to a class; term assignment is not supported.
            </Box>
          </Box>

          {lookupsLoading && (
            <Box role="status" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <CircularProgress size={18} /> Loading classes and subjects…
            </Box>
          )}
          {lookupError && (
            <ErrorState
              error={lookupError}
              title="Classes and subjects unavailable"
              retry={() => { void classesQuery.refetch(); void coursesQuery.refetch(); }}
            />
          )}

          {/* Publish Immediately */}
          <Box sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}>
            <Checkbox
              id="publish"
              checked={formData.is_published}
              onCheckedChange={(checked) => setFormData(prev => ({ ...prev, is_published: !!checked }))}
            />
            <Label htmlFor="publish" sx={{ cursor: 'pointer' }}>
              Publish immediately (make visible to students)
            </Label>
          </Box>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={uploadMutation.isPending || lookupsLoading || !!lookupError}>
              {uploadMutation.isPending ? (
                <>
                  <CircularProgress size={16} sx={{ mr: 1 }} />
                  Uploading...
                </>
              ) : (
                <>
                  <UploadIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  Upload
                </>
              )}
            </Button>
          </DialogFooter>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
