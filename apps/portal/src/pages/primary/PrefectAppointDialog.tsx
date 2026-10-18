import React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import Box from "@mui/material/Box";
import { useAuth } from '@/contexts/AuthContext';
import { useStudents } from '@/hooks/queries/useStudents';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { appointPrefect } from '@/lib/api/institution';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { tenantToday } from '@/lib/date/tenant-day';

export interface PrefectPositionOption {
  title: string;
}

interface PrefectAppointDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  positions: PrefectPositionOption[];
  academicYearId?: string;
}

export const PrefectAppointDialog: React.FC<PrefectAppointDialogProps> = ({
  open,
  onOpenChange,
  positions,
  academicYearId,
}) => {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const { data: students, isLoading: studentsLoading } = useStudents({});
  const { locale, isLoading: configLoading } = useTenantConfig();

  const [studentId, setStudentId] = React.useState('');
  const [position, setPosition] = React.useState('');
  const [appointedDate, setAppointedDate] = React.useState('');

  // useCallback so the effect can list this instead of omitting it; an inline
  // definition changes identity every render.
  const reset = React.useCallback(() => {
    setStudentId('');
    setPosition('');
    setAppointedDate(tenantToday(locale.timezone));
  }, [locale.timezone]);
  React.useEffect(() => {
    if (!open || configLoading) return;
    // INV-TIME-001: prefect_board.appointed_date is DATE. Refresh it from the
    // tenant calendar for each dialog opening rather than the viewer's day.
    reset();
  }, [configLoading, open, reset]);

  const mutation = useMutation({
    mutationFn: () =>
      appointPrefect({
        student_id: studentId,
        position,
        academic_year_id: academicYearId || '',
        appointed_date: appointedDate,
        appointed_by: profile?.id || '',
        is_active: true,
      }),
    onSuccess: async () => {
      toast.success('Prefect appointed');
      await queryClient.invalidateQueries({ queryKey: ['prefects'] });
      onOpenChange(false);
      reset();
    },
    onError: (error: Error) => {
      toast.error(`Failed to appoint prefect: ${error.message}`);
    },
  });

  const handleSubmit = () => {
    if (!studentId || !position) {
      toast.error('Select a student and a position');
      return;
    }
    if (!academicYearId) {
      toast.error('No active academic year configured');
      return;
    }
    mutation.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: 'lg' }}>
        <DialogHeader>
          <DialogTitle>Appoint New Prefect</DialogTitle>
          <DialogDescription>
            Select a student and assign them a leadership position
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <div>
            <Label>Student</Label>
            <Select value={studentId} onValueChange={setStudentId}>
              <SelectTrigger>
                <SelectValue placeholder="Select student" />
              </SelectTrigger>
              <SelectContent>
                {studentsLoading ? (
                  <SelectItem value="" disabled>Loading...</SelectItem>
                ) : !students || students.length === 0 ? (
                  <SelectItem value="" disabled>No students found</SelectItem>
                ) : (
                  students.map((student) => (
                    <SelectItem key={student.id} value={student.id}>
                      {student.first_name} {student.last_name}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Position</Label>
            <Select value={position} onValueChange={setPosition}>
              <SelectTrigger>
                <SelectValue placeholder="Select position" />
              </SelectTrigger>
              <SelectContent>
                {positions.map((pos) => (
                  <SelectItem key={pos.title} value={pos.title}>{pos.title}</SelectItem>
                ))}
                <SelectItem value="Class Prefect">Class Prefect</SelectItem>
                <SelectItem value="Library Prefect">Library Prefect</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Appointed Date</Label>
            <Input
              type="date"
              value={appointedDate}
              onChange={(e) => setAppointedDate(e.target.value)}
            />
          </div>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={mutation.isPending || configLoading}>
            {mutation.isPending ? 'Appointing...' : 'Appoint Prefect'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default PrefectAppointDialog;
