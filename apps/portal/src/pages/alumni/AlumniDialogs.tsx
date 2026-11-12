/**
 * Dialog components for Alumni Dashboard: CreateAlumniEventDialog
 */

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useCreateAlumniEvent } from '@/hooks/queries/useDocumentsAlumni';
import { toast } from 'sonner';
import Box from "@mui/material/Box";

// RecordDonationDialog was removed (feature 44, US-44.3, FR-005): it posted a
// typed amount to POST /alumni/:alumniId/contributions, which the backend
// refuses. Money is recorded only by linking a finance settlement
// (contributions/AttachSettlementDialog); goods and service offers use
// contributions/OfferContributionDialog. Neither accepts a typed amount.

export function CreateAlumniEventDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    event_date: '',
    location: '',
  });

  const createMutation = useCreateAlumniEvent();

  const handleSubmit = async () => {
    try {
      await createMutation.mutateAsync(formData);
      toast.success('Event created successfully');
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to create event');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create Alumni Event</DialogTitle>
          <DialogDescription>Schedule a new alumni event</DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Event Title *</Label>
            <Input value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Date *</Label>
            <Input type="date" value={formData.event_date} onChange={(e) => setFormData({ ...formData, event_date: e.target.value })} />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Location</Label>
            <Input value={formData.location} onChange={(e) => setFormData({ ...formData, location: e.target.value })} />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Description</Label>
            <Textarea value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} rows={3} />
          </Box>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={() => { void handleSubmit(); }} disabled={!formData.title || !formData.event_date}>Create Event</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
