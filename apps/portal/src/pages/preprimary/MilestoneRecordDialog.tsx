/**
 * Milestone Record Dialog
 * Dialog for recording developmental milestone progress
 */

import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import Box from "@mui/material/Box";

interface Milestone {
  id: string;
  domain: string;
  milestone_name: string;
  description?: string;
  age_range_months_min?: number;
  age_range_months_max?: number;
  is_active?: boolean;
}

// Status progression
const statusConfig = {
  not_started: { label: 'Not Started', color: 'bg-gray-200', order: 0 },
  emerging: { label: 'Emerging', color: 'bg-yellow-300', order: 1 },
  developing: { label: 'Developing', color: 'bg-blue-300', order: 2 },
  achieved: { label: 'Achieved', color: 'bg-green-400', order: 3 },
  exceeded: { label: 'Exceeded', color: 'bg-purple-400', order: 4 }
};

interface MilestoneRecordDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedMilestone: Milestone | null;
  recordForm: { status: string; notes: string };
  onFormChange: (form: { status: string; notes: string }) => void;
  onSubmit: () => void;
  isSubmitting?: boolean;
}

export function MilestoneRecordDialog({
  open,
  onOpenChange,
  selectedMilestone,
  recordForm,
  onFormChange,
  onSubmit,
  isSubmitting,
}: MilestoneRecordDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record Milestone Progress</DialogTitle>
          <DialogDescription>
            {selectedMilestone?.milestone_name}
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <div>
            <Label>Progress Status</Label>
            <Select
              value={recordForm.status}
              onValueChange={(v) => onFormChange({ ...recordForm, status: v })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select status" />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(statusConfig).map(([key, config]) => (
                  <SelectItem key={key} value={key}>{config.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Observation Notes</Label>
            <Textarea
              placeholder="Enter observations about this milestone..."
              value={recordForm.notes}
              onChange={(e) => onFormChange({ ...recordForm, notes: e.target.value })}
            />
          </div>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={onSubmit}
            disabled={!recordForm.status || isSubmitting}
          >
            Save Progress
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
