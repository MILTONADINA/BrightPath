import React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useStudents } from '@/hooks/queries/useStudents';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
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
import { toast } from 'sonner';
import { createCareerAssessment } from '@/lib/api/institution';
import Box from '@mui/material/Box';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { tenantToday } from '@/lib/date/tenant-day';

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

const emptySessionForm = (sessionDate = ''): SessionFormState => ({
  selectedStudent: '',
  selectedType: '',
  sessionDate,
  sessionNotes: '',
  recommendedCareers: '',
});

export const CareerSessionDialog: React.FC<CareerSessionDialogProps> = ({ open, onOpenChange }) => {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const {
    data: studentsData,
    isLoading: studentsLoading,
    isError: studentsFailed,
    error: studentsError,
    refetch: refetchStudents,
  } = useStudents(profile?.tenant_id || '');
  const students = studentsData || [];
  const { locale, isLoading: configLoading } = useTenantConfig();

  const [form, setForm] = React.useState<SessionFormState>(() => emptySessionForm());

  // useCallback so the effect can depend on this rather than omit it: an inline
  // definition gets a new identity every render, so listing it would re-run the
  // reset on every render, and omitting it hid the dependency from the linter.
  const resetForm = React.useCallback(() => {
    setForm(emptySessionForm(tenantToday(locale.timezone)));
  }, [locale.timezone]);
  React.useEffect(() => {
    if (!open || configLoading) return;
    // INV-TIME-001: sessionDate maps to career_assessments.assessment_date DATE;
    // opening/reset must use the tenant's day, not the viewer device day.
    resetForm();
  }, [configLoading, open, resetForm]);

  const createSessionMutation = useMutation({
    mutationFn: async (input: {
      student_id: string;
      assessment_date: string;
      assessment_type:
        'interest_inventory' | 'aptitude_test' | 'personality_assessment' | 'counselor_session';
      counselor_notes?: string;
      recommended_careers?: string[];
    }) => createCareerAssessment(input),
    onSuccess: async () => {
      toast.success('Counseling session recorded successfully');
      await queryClient.invalidateQueries({ queryKey: ['career-sessions'] });
      await queryClient.invalidateQueries({ queryKey: ['career-counseling-stats'] });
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
      assessment_type: form.selectedType as
        'interest_inventory' | 'aptitude_test' | 'personality_assessment' | 'counselor_session',
      counselor_notes: form.sessionNotes || undefined,
      recommended_careers: form.recommendedCareers
        ? form.recommendedCareers.split(',').map((c) => c.trim())
        : undefined,
    });
  };

  const updateField = (field: keyof SessionFormState, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: 'lg' }}>
        <DialogHeader>
          <DialogTitle>New Counseling Session</DialogTitle>
          <DialogDescription>Record a new career counseling session</DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <div>
            <Label>Student *</Label>
            <Select
              value={form.selectedStudent}
              onValueChange={(v) => updateField('selectedStudent', v)}
              disabled={studentsFailed}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select student" />
              </SelectTrigger>
              <SelectContent>
                {studentsLoading ? (
                  <SelectItem value="" disabled>
                    Loading...
                  </SelectItem>
                ) : studentsFailed ? (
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
            {studentsFailed && (
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 1,
                  mt: 1,
                }}
              >
                <Box component="p" sx={{ color: 'error.main', fontSize: '0.875rem' }}>
                  {studentsError instanceof Error
                    ? studentsError.message
                    : 'Students could not be loaded'}
                </Box>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    void refetchStudents();
                  }}
                >
                  Retry
                </Button>
              </Box>
            )}
          </div>
          <div>
            <Label>Session Type *</Label>
            <Select value={form.selectedType} onValueChange={(v) => updateField('selectedType', v)}>
              <SelectTrigger>
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                {assessmentTypes.map((type) => (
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
            <Label>Notes &amp; Outcomes</Label>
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
            disabled={
              createSessionMutation.isPending || configLoading || studentsLoading || studentsFailed
            }
          >
            {createSessionMutation.isPending ? 'Saving...' : 'Save Session'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default CareerSessionDialog;
