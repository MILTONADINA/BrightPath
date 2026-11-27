/**
 * ApplicationDialog — Create/edit university application dialog
 */

import React from 'react';
import Box from '@mui/material/Box';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { Student } from '@/lib/api/students';
import { COUNTRY_OPTIONS, type ApplicationFormData } from './ApplicationDialog.types';

interface ApplicationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formData: ApplicationFormData;
  onFormChange: (data: ApplicationFormData) => void;
  onSubmit: () => void;
  isPending: boolean;
  /** Wire student rows from useStudents (snake_case); only the name fields are read. */
  students: Array<Pick<Student, 'id' | 'first_name' | 'last_name'>>;
  studentsLoading: boolean;
  studentsError?: unknown;
  onRetryStudents?: () => void;
}

const ApplicationDialog: React.FC<ApplicationDialogProps> = ({
  open,
  onOpenChange,
  formData,
  onFormChange,
  onSubmit,
  isPending,
  students,
  studentsLoading,
  studentsError,
  onRetryStudents,
}) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: 'lg' }}>
        <DialogHeader>
          <DialogTitle>New University Application</DialogTitle>
          <DialogDescription>Record a new university application for a student</DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <div>
            <Label>Student *</Label>
            <Select
              value={formData.studentId}
              disabled={Boolean(studentsError)}
              onValueChange={(v) => onFormChange({ ...formData, studentId: v })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select student" />
              </SelectTrigger>
              <SelectContent>
                {studentsLoading ? (
                  <SelectItem value="" disabled>
                    Loading...
                  </SelectItem>
                ) : studentsError ? (
                  <SelectItem value="" disabled>
                    Students unavailable
                  </SelectItem>
                ) : students.length === 0 ? (
                  <SelectItem value="" disabled>
                    No students found
                  </SelectItem>
                ) : (
                  students.map((student) => (
                    <SelectItem key={student.id} value={student.id}>
                      {student.first_name} {student.last_name}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
            {Boolean(studentsError) && (
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 1,
                  mt: 1,
                }}
              >
                <Box component="p" sx={{ color: 'error.main', fontSize: '0.875rem' }}>
                  Students could not be loaded
                </Box>
                <Button variant="outline" size="sm" onClick={onRetryStudents}>
                  Retry
                </Button>
              </Box>
            )}
          </div>
          <div>
            <Label>University Name *</Label>
            <Input
              placeholder="e.g., University of Nairobi"
              value={formData.universityName}
              onChange={(e) => onFormChange({ ...formData, universityName: e.target.value })}
            />
          </div>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: 2,
            }}
          >
            <div>
              <Label>Country *</Label>
              <Select
                value={formData.country}
                onValueChange={(v) => onFormChange({ ...formData, country: v })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select country" />
                </SelectTrigger>
                <SelectContent>
                  {COUNTRY_OPTIONS.map((country) => (
                    <SelectItem key={country.value} value={country.value}>
                      {country.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Application Date</Label>
              <Input
                type="date"
                value={formData.applicationDate}
                onChange={(e) =>
                  onFormChange({
                    ...formData,
                    applicationDate: e.target.value,
                  })
                }
              />
            </div>
          </Box>
          <div>
            <Label>Program Applied For *</Label>
            <Input
              placeholder="e.g., Bachelor of Science in Computer Science"
              value={formData.programApplied}
              onChange={(e) => onFormChange({ ...formData, programApplied: e.target.value })}
            />
          </div>
          <div>
            <Label>Application Reference (optional)</Label>
            <Input
              placeholder="e.g., APP-2026-001234"
              value={formData.applicationRef}
              onChange={(e) => onFormChange({ ...formData, applicationRef: e.target.value })}
            />
          </div>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={onSubmit} disabled={isPending || Boolean(studentsError)}>
            {isPending ? 'Saving...' : 'Save Application'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ApplicationDialog;
