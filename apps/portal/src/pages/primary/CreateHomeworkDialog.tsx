import React from 'react';
import Box from "@mui/material/Box";
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

interface NewHomework {
  title: string;
  description: string;
  class_id: string;
  subject_id: string;
  due_date: string;
  estimated_minutes: number;
  max_points: number;
}

interface CreateHomeworkDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  newHomework: NewHomework;
  setNewHomework: React.Dispatch<React.SetStateAction<NewHomework>>;
  onSubmit: () => void;
  isPending: boolean;
  classes?: Array<{ id: string; name: string }>;
  subjects?: Array<{ id: string; name: string }>;
}

export function CreateHomeworkDialog({
  open,
  onOpenChange,
  newHomework,
  setNewHomework,
  onSubmit,
  isPending,
  classes,
  subjects,
}: CreateHomeworkDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: 'lg' }}>
        <DialogHeader>
          <DialogTitle>Create Homework Assignment</DialogTitle>
          <DialogDescription>
            Assign homework to a class
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <div>
            <Label>Title</Label>
            <Input
              placeholder="e.g., Math Chapter 5 Exercises"
              value={newHomework.title}
              onChange={(e) => setNewHomework(prev => ({ ...prev, title: e.target.value }))}
            />
          </div>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <div>
              <Label>Class</Label>
              <Select
                value={newHomework.class_id}
                onValueChange={(v) => setNewHomework(prev => ({ ...prev, class_id: v }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select class" />
                </SelectTrigger>
                <SelectContent>
                  {classes?.map(cls => (
                    <SelectItem key={cls.id} value={cls.id}>{cls.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Subject</Label>
              <Select
                value={newHomework.subject_id}
                onValueChange={(v) => setNewHomework(prev => ({ ...prev, subject_id: v }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select subject" />
                </SelectTrigger>
                <SelectContent>
                  {subjects?.map(sub => (
                    <SelectItem key={sub.id} value={sub.id}>{sub.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </Box>
          <div>
            <Label>Description</Label>
            <Textarea
              placeholder="Instructions for the assignment..."
              value={newHomework.description}
              onChange={(e) => setNewHomework(prev => ({ ...prev, description: e.target.value }))}
            />
          </div>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 2 }}>
            <div>
              <Label>Due Date</Label>
              <Input
                type="date"
                value={newHomework.due_date}
                onChange={(e) => setNewHomework(prev => ({ ...prev, due_date: e.target.value }))}
              />
            </div>
            <div>
              <Label>Est. Minutes</Label>
              <Input
                type="number"
                value={newHomework.estimated_minutes}
                onChange={(e) => setNewHomework(prev => ({ ...prev, estimated_minutes: parseInt(e.target.value) || 30 }))}
              />
            </div>
            <div>
              <Label>Max Points</Label>
              <Input
                type="number"
                value={newHomework.max_points}
                onChange={(e) => setNewHomework(prev => ({ ...prev, max_points: parseInt(e.target.value) || 10 }))}
              />
            </div>
          </Box>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={onSubmit}
            disabled={
              !newHomework.title ||
              !newHomework.class_id ||
              !newHomework.subject_id ||
              isPending
            }
          >
            {isPending ? "Creating..." : "Create Assignment"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
