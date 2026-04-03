/**
 * Program Create/Edit Dialog
 * Form dialog for creating and editing academic programs
 */

import Box from "@mui/material/Box";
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
import type { ProgramFormData } from "@/hooks/useProgramsManagement";

const programTypes = [
  { value: "certificate", label: "Certificate" },
  { value: "diploma", label: "Diploma" },
  { value: "associate_degree", label: "Associate Degree" },
  { value: "bachelors", label: "Bachelor's Degree" },
  { value: "masters", label: "Master's Degree" },
  { value: "doctorate", label: "Doctorate" },
  { value: "postgraduate_diploma", label: "Postgraduate Diploma" },
];

interface ProgramDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formData: ProgramFormData;
  onFormDataChange: (data: ProgramFormData) => void;
  onSubmit: () => void;
  isPending: boolean;
  isEditing: boolean;
}

export function ProgramDialog({
  open,
  onOpenChange,
  formData,
  onFormDataChange,
  onSubmit,
  isPending,
  isEditing,
}: ProgramDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: 'lg', maxHeight: '90vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Edit Program" : "Create Program"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update the program details"
              : "Add a new academic program"}
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="program_code">Program Code *</Label>
              <Input
                id="program_code"
                placeholder="e.g., BSC-CS"
                value={formData.program_code}
                onChange={(e) =>
                  onFormDataChange({ ...formData, program_code: e.target.value })
                }
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="program_type">Program Type *</Label>
              <Select
                value={formData.program_type}
                onValueChange={(value) =>
                  onFormDataChange({ ...formData, program_type: value })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  {programTypes.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="program_name">Program Name *</Label>
            <Input
              id="program_name"
              placeholder="e.g., Bachelor of Science in Computer Science"
              value={formData.program_name}
              onChange={(e) =>
                onFormDataChange({ ...formData, program_name: e.target.value })
              }
            />
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="faculty">Faculty</Label>
              <Input
                id="faculty"
                placeholder="e.g., Science & Technology"
                value={formData.faculty}
                onChange={(e) =>
                  onFormDataChange({ ...formData, faculty: e.target.value })
                }
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="department">Department</Label>
              <Input
                id="department"
                placeholder="e.g., Computer Science"
                value={formData.department}
                onChange={(e) =>
                  onFormDataChange({ ...formData, department: e.target.value })
                }
              />
            </Box>
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="duration_years">Duration (Years) *</Label>
              <Input
                id="duration_years"
                type="number"
                step="0.5"
                min="0.5"
                placeholder="4"
                value={formData.duration_years}
                onChange={(e) =>
                  onFormDataChange({ ...formData, duration_years: e.target.value })
                }
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="credit_hours">Credit Hours Required</Label>
              <Input
                id="credit_hours"
                type="number"
                placeholder="120"
                value={formData.credit_hours_required}
                onChange={(e) =>
                  onFormDataChange({
                    ...formData,
                    credit_hours_required: e.target.value,
                  })
                }
              />
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              placeholder="Program description..."
              value={formData.description}
              onChange={(e) =>
                onFormDataChange({ ...formData, description: e.target.value })
              }
              rows={3}
            />
          </Box>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={onSubmit}
            disabled={
              !formData.program_code ||
              !formData.program_name ||
              !formData.program_type ||
              !formData.duration_years ||
              isPending
            }
          >
            {isPending
              ? "Saving..."
              : isEditing
              ? "Update"
              : "Create"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export { programTypes };
