/**
 * Record Immunization Dialog
 * Extracted from ClinicManagement.tsx
 */

import { useState } from 'react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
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
import { useRecordImmunization } from '@/hooks/queries/useAdvancedFeatures';
import { useStudents } from '@/hooks/queries/useStudents';
import { toast } from 'sonner';
import { Box } from "@mui/material";
import { localCalendarDate } from './local-calendar-date';
import { ErrorState } from '@/components/shared/ErrorState';

interface RecordImmunizationDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export function RecordImmunizationDialog({ open, onOpenChange }: RecordImmunizationDialogProps) {
    const [formData, setFormData] = useState({
        student_id: '',
        vaccine_name: '',
        vaccine_code: '',
        dose_number: 1,
        administration_date: localCalendarDate(),
        next_dose_date: '',
        administered_by: '',
        clinic_facility: '',
        batch_number: '',
        side_effects: '',
    });

    const recordMutation = useRecordImmunization();
    const studentsQuery = useStudents();
    const { data: students } = studentsQuery;

    const handleSubmit = async () => {
        // R67: surface backend rejections. Without a catch, a failed vaccine
        // record left the nurse with an open dialog and NO feedback (the promise
        // rejected past the skipped toast.success). Toast the error and keep the
        // dialog open so the entered data isn't lost.
        try {
            // Backend's @IsOptional() only skips null/undefined — empty strings still
            // hit @IsDateString/@IsString and 400. Omit blank optional fields entirely.
            await recordMutation.mutateAsync({
                student_id: formData.student_id,
                vaccine_name: formData.vaccine_name,
                administration_date: formData.administration_date,
                dose_number: formData.dose_number,
                vaccine_code: formData.vaccine_code || undefined,
                next_dose_date: formData.next_dose_date || undefined,
                administered_by: formData.administered_by || undefined,
                clinic_facility: formData.clinic_facility || undefined,
                batch_number: formData.batch_number || undefined,
                side_effects: formData.side_effects || undefined,
            });
            toast.success('Immunization recorded successfully!');
            onOpenChange(false);
        } catch {
            toast.error('Failed to record immunization. Please try again.');
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent sx={{ maxWidth: '2xl' }}>
                <DialogHeader>
                    <DialogTitle>Record Immunization/Vaccination</DialogTitle>
                    <DialogDescription>Document a student's vaccination</DialogDescription>
                </DialogHeader>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    {studentsQuery.isLoading && <Box role="status">Loading students…</Box>}
                    {studentsQuery.error && (
                        <ErrorState
                            error={studentsQuery.error}
                            title="Student directory unavailable"
                            retry={() => void studentsQuery.refetch()}
                        />
                    )}
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label htmlFor="immunization-student">Student *</Label>
                        <Select
                            value={formData.student_id}
                            onValueChange={(value) => setFormData({ ...formData, student_id: value })}
                        >
                            <SelectTrigger id="immunization-student">
                                <SelectValue placeholder="Select student" />
                            </SelectTrigger>
                            <SelectContent>
                                {!studentsQuery.isLoading && !studentsQuery.error && students?.length === 0 && (
                                    <SelectItem value="__none" disabled>No students found</SelectItem>
                                )}
                                {students?.map((student) => (
                                    <SelectItem key={student.id} value={student.id}>
                                        {student.first_name} {student.last_name}
                                        {student.admission_number ? ` - ${student.admission_number}` : ""}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </Box>

                    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label>Vaccine Name *</Label>
                            <Input
                                value={formData.vaccine_name}
                                onChange={(e) => setFormData({ ...formData, vaccine_name: e.target.value })}
                                placeholder="e.g., COVID-19, Measles, BCG"
                            />
                        </Box>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label>Vaccine Code</Label>
                            <Input
                                value={formData.vaccine_code}
                                onChange={(e) => setFormData({ ...formData, vaccine_code: e.target.value })}
                                placeholder="e.g., CVX-208"
                            />
                        </Box>
                    </Box>

                    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label>Dose Number</Label>
                            <Input
                                type="number"
                                min={1}
                                max={20}
                                value={formData.dose_number}
                                onChange={(e) => {
                                    const n = parseInt(e.target.value, 10);
                                    setFormData({
                                        ...formData,
                                        dose_number: Number.isNaN(n) ? 1 : Math.min(20, Math.max(1, n)),
                                    });
                                }}
                            />
                        </Box>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label>Administration Date *</Label>
                            <Input
                                type="date"
                                value={formData.administration_date}
                                onChange={(e) => setFormData({ ...formData, administration_date: e.target.value })}
                            />
                        </Box>
                    </Box>

                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label>Next Dose Date (if applicable)</Label>
                        <Input
                            type="date"
                            value={formData.next_dose_date}
                            onChange={(e) => setFormData({ ...formData, next_dose_date: e.target.value })}
                        />
                    </Box>

                    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label>Administered By</Label>
                            <Input
                                value={formData.administered_by}
                                onChange={(e) => setFormData({ ...formData, administered_by: e.target.value })}
                                placeholder="Healthcare provider name"
                            />
                        </Box>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label>Clinic/Facility</Label>
                            <Input
                                value={formData.clinic_facility}
                                onChange={(e) => setFormData({ ...formData, clinic_facility: e.target.value })}
                                placeholder="Facility name"
                            />
                        </Box>
                    </Box>

                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label>Batch Number</Label>
                        <Input
                            value={formData.batch_number}
                            onChange={(e) => setFormData({ ...formData, batch_number: e.target.value })}
                            placeholder="Vaccine batch/lot number"
                        />
                    </Box>

                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label>Side Effects (if any)</Label>
                        <Textarea
                            value={formData.side_effects}
                            onChange={(e) => setFormData({ ...formData, side_effects: e.target.value })}
                            placeholder="Document any adverse reactions"
                            rows={3}
                        />
                    </Box>
                </Box>

                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
                    <Button
                        onClick={() => { void handleSubmit(); }}
                        disabled={
                            recordMutation.isPending ||
                            !formData.student_id ||
                            !formData.vaccine_name ||
                            !formData.administration_date
                            || studentsQuery.isLoading
                            || !!studentsQuery.error
                        }
                    >
                        {recordMutation.isPending ? 'Recording…' : 'Record Immunization'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
