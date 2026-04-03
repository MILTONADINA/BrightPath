import React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useStudents } from '@/hooks/queries/useStudents';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { createCareerAssessment } from '@/lib/api/institution';
import Box from "@mui/material/Box";

const assessmentTypes = [
  { value: 'interest_inventory', label: 'Interest Inventory' },
  { value: 'aptitude_test', label: 'Aptitude Test' },
  { value: 'personality_assessment', label: 'Personality Assessment' },
  { value: 'counselor_session', label: 'Counselor Session' },
];

interface CareerSessionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface SessionFormState {
  selectedStudent: string;
  selectedType: string;
  sessionDate: string;
  sessionNotes: string;
  recommendedCareers: string;
}

export const CareerSessionDialog: React.FC<CareerSessionDialogProps> = ({ open, onOpenChange }) => {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const { data: studentsData, isLoading: studentsLoading } = useStudents(profile?.tenant_id || '');
  const students = studentsData || [];

  const [form, setForm] = React.useState<SessionFormState>({
    selectedStudent: '',
    selectedType: '',
    sessionDate: format(new Date(), 'yyyy-MM-dd'),
    sessionNotes: '',
    recommendedCareers: '',
  });

  const resetForm = () => {
    setForm({
      selectedStudent: '',
      selectedType: '',
      sessionDate: format(new Date(), 'yyyy-MM-dd'),
      sessionNotes: '',
      recommendedCareers: '',
    });
  };

  const createSessionMutation = useMutation({
    mutationFn: async (input: {
      student_id: string;
      assessment_date: string;
      assessment_type: 'interest_inventory' | 'aptitude_test' | 'personality_assessment' | 'counselor_session';
      counselor_notes?: string;
      recommended_careers?: string[];
      conducted_by: string;
    }) => createCareerAssessment(input),
    onSuccess: () => {
      toast.success('Counseling session recorded successfully');
      queryClient.invalidateQueries({ queryKey: ['career-sessions'] });
      queryClient.invalidateQueries({ queryKey: ['career-counseling-stats'] });
      onOpenChange(false);
      resetForm();
    },
    onError: (error: Error) => {
      toast.error(`Failed to record session: ${error.message}`);
    },
  });

  const handleSubmitSession = () => {
    if (!form.selectedStudent || !form.selectedType || !profile?.id) {
      toast.error('Please fill in all required fields');
      return;
    }

    createSessionMutation.mutate({
      student_id: form.selectedStudent,
      assessment_date: form.sessionDate,
      assessment_type: form.selectedType as 'interest_inventory' | 'aptitude_test' | 'personality_assessment' | 'counselor_session',
      counselor_notes: form.sessionNotes || undefined,
      recommended_careers: form.recommendedCareers ? form.recommendedCareers.split(',').map(c => c.trim()) : undefined,
      conducted_by: profile.id,
    });
  };

  const updateField = (field: keyof SessionFormState, value: string) => {
    setForm(prev => ({ ...prev, [field]: value }));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: 'lg' }}>
        <DialogHeader>
          <DialogTitle>New Counseling Session</DialogTitle>
          <DialogDescription>
            Record a new career counseling session
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <div>
            <Label>Student *</Label>
            <Select value={form.selectedStudent} onValueChange={(v) => updateField('selectedStudent', v)}>
              <SelectTrigger>
                <SelectValue placeholder="Select student" />
              </SelectTrigger>
              <SelectContent>
                {studentsLoading ? (
                  <SelectItem value="" disabled>Loading...</SelectItem>
                ) : students.length === 0 ? (
                  <SelectItem value="" disabled>No students found</SelectItem>
                ) : (
                  students.map(student => (
                    <SelectItem key={student.id} value={student.id}>
                      {student.firstName} {student.lastName}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Session Type *</Label>
            <Select value={form.selectedType} onValueChange={(v) => updateField('selectedType', v)}>
              <SelectTrigger>
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                {assessmentTypes.map(type => (
                  <SelectItem key={type.value} value={type.value}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Session Date</Label>
            <Input
              type="date"
              value={form.sessionDate}
              onChange={(e) => updateField('sessionDate', e.target.value)}
            />
          </div>
          <div>
            <Label>Notes & Outcomes</Label>
            <Textarea
              placeholder="Summary of discussion, recommendations, and action items..."
              rows={4}
              value={form.sessionNotes}
              onChange={(e) => updateField('sessionNotes', e.target.value)}
            />
          </div>
          <div>
            <Label>Recommended Careers (comma separated)</Label>
            <Input
              placeholder="e.g., Engineer, Architect, Data Scientist"
              value={form.recommendedCareers}
              onChange={(e) => updateField('recommendedCareers', e.target.value)}
            />
          </div>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmitSession}
            disabled={createSessionMutation.isPending}
          >
            {createSessionMutation.isPending ? 'Saving...' : 'Save Session'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default CareerSessionDialog;
