import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import Box from "@mui/material/Box";
import { type ActivityAssessment as ActivityAssessmentType } from '@/lib/api/institution';

interface Child {
  id: string;
  first_name: string;
  last_name: string;
}

export interface ActivityType {
  value: ActivityAssessmentType['activity_type'] | 'all';
  label: string;
  icon?: React.ElementType;
}

export interface ActivityAssessmentDraft {
  student_id: string;
  activity_type: ActivityAssessmentType['activity_type'] | '';
  activity_name: string;
  engagement_level: ActivityAssessmentType['engagement_level'] | '';
  skill_demonstrated: string;
  observations: string;
}

interface RecordActivityDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: Child[] | undefined;
  activityTypes: ActivityType[];
  newAssessment: ActivityAssessmentDraft;
  setNewAssessment: React.Dispatch<React.SetStateAction<RecordActivityDialogProps['newAssessment']>>;
  onSave: () => void;
  isPending: boolean;
}

export function RecordActivityDialog({
  open,
  onOpenChange,
  children,
  activityTypes,
  newAssessment,
  setNewAssessment,
  onSave,
  isPending,
}: RecordActivityDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: 'lg' }}>
        <DialogHeader>
          <DialogTitle>Record Activity Assessment</DialogTitle>
          <DialogDescription>
            Document a child's engagement and skills during an activity
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <div>
            <Label>Child</Label>
            <Select value={newAssessment.student_id} onValueChange={(v) => setNewAssessment(prev => ({ ...prev, student_id: v }))}>
              <SelectTrigger>
                <SelectValue placeholder="Select child" />
              </SelectTrigger>
              <SelectContent>
                {children?.map(child => (
                  <SelectItem key={child.id} value={child.id}>
                    {child.first_name} {child.last_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <div>
              <Label>Activity Type</Label>
              <Select value={newAssessment.activity_type} onValueChange={(value) => {
                const type = activityTypes.find((candidate) => candidate.value === value);
                const selectedValue = type?.value;
                if (selectedValue && selectedValue !== 'all') {
                  setNewAssessment((previous) => ({ ...previous, activity_type: selectedValue }));
                }
              }}>
                <SelectTrigger>
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  {activityTypes.filter(t => t.value !== 'all').map(type => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Engagement Level</Label>
              <Select value={newAssessment.engagement_level} onValueChange={(value) => {
                if (value === 'high' || value === 'moderate' || value === 'low' || value === 'disengaged') {
                  setNewAssessment((previous) => ({ ...previous, engagement_level: value }));
                }
              }}>
                <SelectTrigger>
                  <SelectValue placeholder="Select level" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="moderate">Moderate</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="disengaged">Disengaged</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </Box>
          <div>
            <Label>Activity Name</Label>
            <Input
              placeholder="e.g., Building Block Tower"
              value={newAssessment.activity_name}
              onChange={(e) => setNewAssessment(prev => ({ ...prev, activity_name: e.target.value }))}
            />
          </div>
          <div>
            <Label>Skills Observed (comma separated)</Label>
            <Input
              placeholder="e.g., Problem Solving, Fine Motor"
              value={newAssessment.skill_demonstrated}
              onChange={(e) => setNewAssessment(prev => ({ ...prev, skill_demonstrated: e.target.value }))}
            />
          </div>
          <div>
            <Label>Observations</Label>
            <Textarea
              placeholder="Describe what the child did, said, or demonstrated..."
              rows={3}
              value={newAssessment.observations}
              onChange={(e) => setNewAssessment(prev => ({ ...prev, observations: e.target.value }))}
            />
          </div>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={onSave}
            disabled={!newAssessment.student_id || !newAssessment.activity_type || !newAssessment.activity_name || isPending}
          >
            {isPending ? 'Saving...' : 'Save Assessment'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
