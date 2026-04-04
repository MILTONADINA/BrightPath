import React from 'react';
import Box from "@mui/material/Box";
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

interface CATFormData {
  name: string;
  classId: string;
  subjectId: string;
  assessmentDate: string;
  maxScore: string;
}

interface CreateCATDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formData: CATFormData;
  setFormData: React.Dispatch<React.SetStateAction<CATFormData>>;
  onSubmit: () => void;
  isPending: boolean;
  classes?: Array<{ id: string; name: string }>;
}

export function CreateCATDialog({
  open,
  onOpenChange,
  formData,
  setFormData,
  onSubmit,
  isPending,
  classes,
}: CreateCATDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: 'lg' }}>
        <DialogHeader>
          <DialogTitle>Create New CAT</DialogTitle>
          <DialogDescription>
            Create a new Continuous Assessment Test
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <div>
            <Label>CAT Name *</Label>
            <Input
              placeholder="e.g., CAT 1 - Mathematics"
              value={formData.name}
              onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
            />
          </div>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <div>
              <Label>Class *</Label>
              <Select
                value={formData.classId}
                onValueChange={(v) => setFormData(prev => ({ ...prev, classId: v }))}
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
              <Label>Subject *</Label>
              <Select
                value={formData.subjectId}
                onValueChange={(v) => setFormData(prev => ({ ...prev, subjectId: v }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select subject" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="math">Mathematics</SelectItem>
                  <SelectItem value="english">English</SelectItem>
                  <SelectItem value="science">Science</SelectItem>
                  <SelectItem value="social">Social Studies</SelectItem>
                  <SelectItem value="kiswahili">Kiswahili</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <div>
              <Label>Assessment Date</Label>
              <Input
                type="date"
                value={formData.assessmentDate}
                onChange={(e) => setFormData(prev => ({ ...prev, assessmentDate: e.target.value }))}
              />
            </div>
            <div>
              <Label>Max Score</Label>
              <Input
                type="number"
                placeholder="30"
                value={formData.maxScore}
                onChange={(e) => setFormData(prev => ({ ...prev, maxScore: e.target.value }))}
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
            disabled={isPending}
          >
            {isPending ? 'Creating...' : 'Create CAT'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
