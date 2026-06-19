/**
 * Competency Assessment Create Dialog
 * Form for recording a new competency assessment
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

const resultOptions = [
  { value: "competent", label: "Competent (C)" },
  { value: "not_yet_competent", label: "Not Yet Competent (NYC)" },
];

interface CompetencyUnit {
  id: string;
  code: string;
  title: string;
}

interface AssessmentFormData {
  student_id: string;
  enrollment_id: string;
  competency_unit_id: string;
  theory_result: string;
  practical_result: string;
  remarks: string;
}

interface CompetencyAssessmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formData: AssessmentFormData;
  onFormDataChange: (data: AssessmentFormData) => void;
  units: CompetencyUnit[] | undefined;
  onSubmit: () => void;
  isPending: boolean;
}

export function CompetencyAssessmentDialog({
  open,
  onOpenChange,
  formData,
  onFormDataChange,
  units,
  onSubmit,
  isPending,
}: CompetencyAssessmentDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: { sm: '500px' } }}>
        <DialogHeader>
          <DialogTitle>Record Competency Assessment</DialogTitle>
          <DialogDescription>
            Assess student competency for a specific unit
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="student">Student *</Label>
            <Input
              id="student"
              placeholder="Enter student ID"
              value={formData.student_id}
              onChange={(e) => onFormDataChange({ ...formData, student_id: e.target.value })}
            />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="enrollment">Program Enrollment *</Label>
            <Input
              id="enrollment"
              placeholder="Enter program enrollment ID"
              value={formData.enrollment_id}
              onChange={(e) => onFormDataChange({ ...formData, enrollment_id: e.target.value })}
            />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="unit">Competency Unit *</Label>
            <Select
              value={formData.competency_unit_id}
              onValueChange={(value) =>
                onFormDataChange({ ...formData, competency_unit_id: value })
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Select unit" />
              </SelectTrigger>
              <SelectContent>
                {units?.map((unit) => (
                  <SelectItem key={unit.id} value={unit.id}>
                    {unit.code} - {unit.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="theory">Theory Result</Label>
              <Select
                value={formData.theory_result}
                onValueChange={(value) =>
                  onFormDataChange({ ...formData, theory_result: value })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select result" />
                </SelectTrigger>
                <SelectContent>
                  {resultOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="practical">Practical Result</Label>
              <Select
                value={formData.practical_result}
                onValueChange={(value) =>
                  onFormDataChange({ ...formData, practical_result: value })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select result" />
                </SelectTrigger>
                <SelectContent>
                  {resultOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="remarks">Remarks</Label>
            <Textarea
              id="remarks"
              placeholder="Assessment feedback and notes..."
              value={formData.remarks}
              onChange={(e) => onFormDataChange({ ...formData, remarks: e.target.value })}
            />
          </Box>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={onSubmit} disabled={isPending}>
            {isPending ? "Saving..." : "Save Assessment"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
