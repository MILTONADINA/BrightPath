/**
 * Assessment Form Dialog
 * Create and edit assessment dialog with form fields
 */

import Box from "@mui/material/Box";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
// Single canonical source of truth — must match the backend AssessmentType
// @IsEnum. Importing it (instead of a hand-maintained local copy) guarantees
// the dropdown can never offer an option the backend rejects with a 400.
import { ASSESSMENT_TYPES } from "@/lib/constants/grades";

interface Term {
  id: string;
  name: string;
  is_current?: boolean;
}

interface AssessmentFormData {
  name: string;
  type: string;
  max_marks: number;
  weight: number;
  due_date: string;
  term_id: string;
}

interface AssessmentFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formData: AssessmentFormData;
  onFormDataChange: (data: AssessmentFormData) => void;
  onSubmit: () => void;
  isPending: boolean;
  isEditing: boolean;
  terms: Term[] | undefined;
}

export function AssessmentFormDialog({
  open,
  onOpenChange,
  formData,
  onFormDataChange,
  onSubmit,
  isPending,
  isEditing,
  terms,
}: AssessmentFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Edit Assessment" : "Create Assessment"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update assessment details"
              : "Add a new assessment for the school"}
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="name">Assessment Name</Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) =>
                onFormDataChange({ ...formData, name: e.target.value })
              }
              placeholder="e.g., Mid-Term Exam 2024"
            />
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="type">Type</Label>
              <Select
                value={formData.type}
                onValueChange={(value) =>
                  onFormDataChange({ ...formData, type: value })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ASSESSMENT_TYPES.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="term">Term</Label>
              <Select
                value={formData.term_id}
                onValueChange={(value) =>
                  onFormDataChange({ ...formData, term_id: value })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select term" />
                </SelectTrigger>
                <SelectContent>
                  {terms?.map((term) => (
                    <SelectItem key={term.id} value={term.id}>
                      {term.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="max_marks">Max Marks</Label>
              <Input
                id="max_marks"
                type="number"
                value={formData.max_marks}
                onChange={(e) =>
                  onFormDataChange({
                    ...formData,
                    max_marks: parseInt(e.target.value) || 0,
                  })
                }
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="weight">Weight (%)</Label>
              <Input
                id="weight"
                type="number"
                value={formData.weight}
                onChange={(e) =>
                  onFormDataChange({
                    ...formData,
                    weight: parseInt(e.target.value) || 0,
                  })
                }
              />
            </Box>
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="due_date">Due Date</Label>
            <Input
              id="due_date"
              type="date"
              value={formData.due_date}
              onChange={(e) =>
                onFormDataChange({ ...formData, due_date: e.target.value })
              }
            />
          </Box>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={onSubmit}
            disabled={isPending || !formData.name}
          >
            {isPending
              ? isEditing
                ? "Saving..."
                : "Creating..."
              : isEditing
              ? "Save Changes"
              : "Create"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Re-export the canonical list so existing importers (AssessmentsFilters)
// keep working off the single source of truth.
export { ASSESSMENT_TYPES };
