import Box from "@mui/material/Box";
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { StudentClub } from '@/lib/api/institution';

interface ClubFormData {
  name: string;
  category: StudentClub['category'] | '';
  description: string;
  meetingSchedule: string;
}

interface CreateClubDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formData: ClubFormData;
  setFormData: React.Dispatch<React.SetStateAction<ClubFormData>>;
  onSubmit: () => void;
  isPending: boolean;
  categories: Array<{ value: string; label: string }>;
}

export function CreateClubDialog({
  open,
  onOpenChange,
  formData,
  setFormData,
  onSubmit,
  isPending,
  categories,
}: CreateClubDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: 'lg' }}>
        <DialogHeader>
          <DialogTitle>Create New Club</DialogTitle>
          <DialogDescription>
            Set up a new student club or society
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <div>
            <Label>Club Name *</Label>
            <Input
              placeholder="e.g., Science Club"
              value={formData.name}
              onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
            />
          </div>
          <div>
            <Label>Category *</Label>
            <Select
              value={formData.category}
              onValueChange={(v) => setFormData(prev => ({ ...prev, category: v as StudentClub['category'] }))}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent>
                {categories.filter(c => c.value !== 'all').map(cat => (
                  <SelectItem key={cat.value} value={cat.value}>
                    {cat.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Description</Label>
            <Textarea
              placeholder="Brief description of the club"
              value={formData.description}
              onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
              rows={3}
            />
          </div>
          <div>
            <Label>Meeting Schedule</Label>
            <Input
              placeholder="e.g., Every Tuesday at 3:30 PM"
              value={formData.meetingSchedule}
              onChange={(e) => setFormData(prev => ({ ...prev, meetingSchedule: e.target.value }))}
            />
          </div>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={onSubmit}
            disabled={isPending}
          >
            {isPending ? 'Creating...' : 'Create Club'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
