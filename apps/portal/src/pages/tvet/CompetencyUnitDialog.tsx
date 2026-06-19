/**
 * Competency Unit Create/Edit Dialog
 * Form dialog for creating or editing TVET competency units
 */

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import Box from "@mui/material/Box";

const levels = [
  { value: "1", label: "Level 1" },
  { value: "2", label: "Level 2" },
  { value: "3", label: "Level 3" },
  { value: "4", label: "Level 4" },
  { value: "5", label: "Level 5" },
];

interface CompetencyUnitFormData {
  program_id: string;
  code: string;
  title: string;
  description: string;
  level: string;
  theory_hours: number;
  practical_hours: number;
}

interface ProgramOption {
  id: string;
  name: string;
}

interface CompetencyUnitDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formData: CompetencyUnitFormData;
  onFormDataChange: (data: CompetencyUnitFormData) => void;
  programs: ProgramOption[];
  onSubmit: () => void;
  isPending: boolean;
}

export function CompetencyUnitDialog({
  open,
  onOpenChange,
  formData,
  onFormDataChange,
  programs,
  onSubmit,
  isPending,
}: CompetencyUnitDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: { sm: '500px' } }}>
        <DialogHeader>
          <DialogTitle>Create Competency Unit</DialogTitle>
          <DialogDescription>
            Add a new competency unit to the curriculum
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="program">Program *</Label>
            <Select
              value={formData.program_id}
              onValueChange={(value) => onFormDataChange({ ...formData, program_id: value })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select program" />
              </SelectTrigger>
              <SelectContent>
                {programs.map((program) => (
                  <SelectItem key={program.id} value={program.id}>
                    {program.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="code">Unit Code *</Label>
              <Input
                id="code"
                placeholder="e.g., ICT-101"
                value={formData.code}
                onChange={(e) => onFormDataChange({ ...formData, code: e.target.value })}
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="level">Level</Label>
              <Select
                value={formData.level}
                onValueChange={(value) => onFormDataChange({ ...formData, level: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select level" />
                </SelectTrigger>
                <SelectContent>
                  {levels.map((level) => (
                    <SelectItem key={level.value} value={level.value}>
                      {level.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="title">Unit Title *</Label>
            <Input
              id="title"
              placeholder="e.g., Introduction to Computer Systems"
              value={formData.title}
              onChange={(e) => onFormDataChange({ ...formData, title: e.target.value })}
            />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              placeholder="Unit description and learning objectives..."
              value={formData.description}
              onChange={(e) => onFormDataChange({ ...formData, description: e.target.value })}
            />
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="theory">Theory Hours</Label>
              <Input
                id="theory"
                type="number"
                min={0}
                value={formData.theory_hours}
                onChange={(e) =>
                  onFormDataChange({ ...formData, theory_hours: parseInt(e.target.value) || 0 })
                }
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="practical">Practical Hours</Label>
              <Input
                id="practical"
                type="number"
                min={0}
                value={formData.practical_hours}
                onChange={(e) =>
                  onFormDataChange({ ...formData, practical_hours: parseInt(e.target.value) || 0 })
                }
              />
            </Box>
          </Box>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={onSubmit} disabled={isPending}>
            {isPending ? "Creating..." : "Create Unit"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
