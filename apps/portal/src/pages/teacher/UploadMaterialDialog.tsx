import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import Box from "@mui/material/Box";

interface MaterialFormData {
  title: string;
  description: string;
  category: "notes" | "assignment" | "past_paper" | "reference" | "other";
  course_id: string | null;
  class_id: string | null;
  term_id: string | null;
  is_published: boolean;
}

const MATERIAL_CATEGORIES: ReadonlyArray<MaterialFormData["category"]> = [
  "notes", "assignment", "past_paper", "reference", "other",
];

interface UploadMaterialDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formData: MaterialFormData;
  onFormDataChange: (data: MaterialFormData) => void;
  onFileChange: (file: File | null) => void;
  onUpload: () => void;
  isUploading: boolean;
}

export function UploadMaterialDialog({
  open,
  onOpenChange,
  formData,
  onFormDataChange,
  onFileChange,
  onUpload,
  isUploading,
}: UploadMaterialDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: { sm: '500px' } }}>
        <DialogHeader>
          <DialogTitle>Upload Course Material</DialogTitle>
          <DialogDescription>
            Add a new learning resource for your students
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="file">File *</Label>
            <Input
              id="file"
              type="file"
              onChange={(e) => onFileChange(e.target.files?.[0] || null)}
            />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="title">Title *</Label>
            <Input
              id="title"
              placeholder="e.g., Chapter 1 Notes"
              value={formData.title}
              onChange={(e) => onFormDataChange({ ...formData, title: e.target.value })}
            />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              placeholder="Brief description of the material"
              value={formData.description}
              onChange={(e) => onFormDataChange({ ...formData, description: e.target.value })}
            />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="category">Category</Label>
            <Select
              value={formData.category}
              onValueChange={(value) => {
                const category = MATERIAL_CATEGORIES.find((item) => item === value);
                if (category) onFormDataChange({ ...formData, category });
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="notes">Notes</SelectItem>
                <SelectItem value="assignment">Assignment</SelectItem>
                <SelectItem value="past_paper">Past Paper</SelectItem>
                <SelectItem value="reference">Reference</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
          </Box>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={onUpload} disabled={isUploading}>
            {isUploading ? "Uploading..." : "Upload"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export type { MaterialFormData };
