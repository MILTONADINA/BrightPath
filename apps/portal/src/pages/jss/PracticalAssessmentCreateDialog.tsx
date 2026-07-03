/**
 * Practical Assessment Create Dialog
 * Form dialog for creating a new JSS practical assessment
 */

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import Box from "@mui/material/Box";

const practicalSubjects = [
  'Home Science',
  'Agriculture',
  'Art & Craft',
  'Music',
  'Physical Education',
  'Computer Studies',
  'Pre-Technical Studies'
];

interface AssessmentForm {
  subject: string;
  assessment_name: string;
  description: string;
  max_score: number;
  skills_assessed: string;
  assessment_date: string;
}

interface PracticalAssessmentCreateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formData: AssessmentForm;
  onFormDataChange: (data: AssessmentForm) => void;
  onSubmit: () => void;
  isPending: boolean;
}

export function PracticalAssessmentCreateDialog({
  open,
  onOpenChange,
  formData,
  onFormDataChange,
  onSubmit,
  isPending,
}: PracticalAssessmentCreateDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: 'lg' }}>
        <DialogHeader>
          <DialogTitle>Create Practical Assessment</DialogTitle>
          <DialogDescription>
            Set up a new hands-on skills assessment for students
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <div>
            <Label>Subject</Label>
            <Select value={formData.subject} onValueChange={(v) => onFormDataChange({ ...formData, subject: v })}>
              <SelectTrigger>
                <SelectValue placeholder="Select subject" />
              </SelectTrigger>
              <SelectContent>
                {practicalSubjects.map(subject => (
                  <SelectItem key={subject} value={subject}>{subject}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Assessment Name</Label>
            <Input
              placeholder="e.g., Cooking Basic Meals"
              value={formData.assessment_name}
              onChange={(e) => onFormDataChange({ ...formData, assessment_name: e.target.value })}
            />
          </div>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <div>
              <Label>Max Score</Label>
              <Input
                type="number"
                value={formData.max_score}
                onChange={(e) => onFormDataChange({ ...formData, max_score: Number(e.target.value) })}
              />
            </div>
            <div>
              <Label>Date</Label>
              <Input
                type="date"
                value={formData.assessment_date}
                onChange={(e) => onFormDataChange({ ...formData, assessment_date: e.target.value })}
              />
            </div>
          </Box>
          <div>
            <Label>Skills to Assess (comma separated)</Label>
            <Input
              placeholder="e.g., Technique, Safety, Presentation"
              value={formData.skills_assessed}
              onChange={(e) => onFormDataChange({ ...formData, skills_assessed: e.target.value })}
            />
          </div>
          <div>
            <Label>Description</Label>
            <Textarea
              placeholder="Describe the assessment requirements..."
              rows={3}
              value={formData.description}
              onChange={(e) => onFormDataChange({ ...formData, description: e.target.value })}
            />
          </div>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={onSubmit}
            disabled={
              !formData.subject ||
              !formData.assessment_name ||
              !formData.assessment_date ||
              !(Number(formData.max_score) >= 1) ||
              isPending
            }
          >
            {isPending ? 'Creating...' : 'Create Assessment'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
