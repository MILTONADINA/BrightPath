import React from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import type { CareerExplorationActivity } from '@/lib/api/institution';
import Box from "@mui/material/Box";

interface ActivityFormData {
  activity_type: CareerExplorationActivity['activity_type'] | '';
  title: string;
  description: string;
  career_cluster: string;
  date: string;
  facilitator: string;
  max_participants: number;
}

interface CreateActivityDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  newActivity: ActivityFormData;
  setNewActivity: React.Dispatch<React.SetStateAction<ActivityFormData>>;
  activityTypes: { value: string; label: string }[];
  careerClusters: { id: string; name: string }[];
  onSubmit: () => void;
  isPending: boolean;
}

export function CreateActivityDialog({
  open,
  onOpenChange,
  newActivity,
  setNewActivity,
  activityTypes,
  careerClusters,
  onSubmit,
  isPending,
}: CreateActivityDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: 'lg' }}>
        <DialogHeader>
          <DialogTitle>Schedule Career Activity</DialogTitle>
          <DialogDescription>
            Create a new career exploration activity for students
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <div>
              <Label>Activity Type</Label>
              <Select value={newActivity.activity_type} onValueChange={(v) => setNewActivity(prev => ({ ...prev, activity_type: v as CareerExplorationActivity['activity_type'] }))}>
                <SelectTrigger>
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  {activityTypes.map(type => (
                    <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Career Cluster</Label>
              <Select value={newActivity.career_cluster} onValueChange={(v) => setNewActivity(prev => ({ ...prev, career_cluster: v }))}>
                <SelectTrigger>
                  <SelectValue placeholder="Select cluster" />
                </SelectTrigger>
                <SelectContent>
                  {careerClusters.map(cluster => (
                    <SelectItem key={cluster.id} value={cluster.name}>{cluster.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </Box>
          <div>
            <Label>Activity Title</Label>
            <Input
              placeholder="e.g., Hospital Visit for Health Sciences"
              value={newActivity.title}
              onChange={(e) => setNewActivity(prev => ({ ...prev, title: e.target.value }))}
            />
          </div>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <div>
              <Label>Date</Label>
              <Input
                type="date"
                value={newActivity.date}
                onChange={(e) => setNewActivity(prev => ({ ...prev, date: e.target.value }))}
              />
            </div>
            <div>
              <Label>Max Participants</Label>
              <Input
                type="number"
                value={newActivity.max_participants}
                onChange={(e) => setNewActivity(prev => ({ ...prev, max_participants: Number(e.target.value) }))}
              />
            </div>
          </Box>
          <div>
            <Label>Facilitator</Label>
            <Input
              placeholder="Name of facilitator or organization"
              value={newActivity.facilitator}
              onChange={(e) => setNewActivity(prev => ({ ...prev, facilitator: e.target.value }))}
            />
          </div>
          <div>
            <Label>Description</Label>
            <Textarea
              placeholder="Describe the activity..."
              rows={3}
              value={newActivity.description}
              onChange={(e) => setNewActivity(prev => ({ ...prev, description: e.target.value }))}
            />
          </div>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={onSubmit}
            disabled={!newActivity.activity_type || !newActivity.title || isPending}
          >
            {isPending ? 'Creating...' : 'Schedule Activity'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export type { ActivityFormData };
