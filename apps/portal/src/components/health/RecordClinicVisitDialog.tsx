/**
 * Record Clinic Visit Dialog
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
import { Checkbox } from '@/components/ui/checkbox';
import { useRecordClinicVisit } from '@/hooks/queries/useAdvancedFeatures';
import { toast } from 'sonner';
import { Box } from "@mui/material";

interface RecordClinicVisitDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export function RecordClinicVisitDialog({ open, onOpenChange }: RecordClinicVisitDialogProps) {
    const [formData, setFormData] = useState({
        student_id: '',
        complaint: '',
        diagnosis: '',
        treatment: '',
        prescription: '',
        temperature: undefined as number | undefined,
        blood_pressure: '',
        weight: undefined as number | undefined,
        referred_to: '',
        return_to_class: true,
        notes: '',
    });

    const recordMutation = useRecordClinicVisit();

    const handleSubmit = async () => {
        await recordMutation.mutateAsync({
            ...formData,
            attended_by: 'current-user-id', // From auth context
        });
        toast.success('Clinic visit recorded successfully!');
        onOpenChange(false);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent sx={{ maxWidth: '3xl', maxHeight: '90vh', overflowY: 'auto' }}>
                <DialogHeader>
                    <DialogTitle>Record Clinic Visit</DialogTitle>
                    <DialogDescription>Document a student's visit to the school clinic</DialogDescription>
                </DialogHeader>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label>Student</Label>
                        <Input placeholder="Search student..." />
                        {/* Should be a proper student selector component */}
                    </Box>

                    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label>Temperature (°C)</Label>
                            <Input
                                type="number"
                                step="0.1"
                                value={formData.temperature || ''}
                                onChange={(e) => setFormData({ ...formData, temperature: parseFloat(e.target.value) })}
                                placeholder="37.0"
                            />
                        </Box>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label>Blood Pressure</Label>
                            <Input
                                value={formData.blood_pressure}
                                onChange={(e) => setFormData({ ...formData, blood_pressure: e.target.value })}
                                placeholder="120/80"
                            />
                        </Box>
                    </Box>

                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label>Weight (kg)</Label>
                        <Input
                            type="number"
                            step="0.1"
                            value={formData.weight || ''}
                            onChange={(e) => setFormData({ ...formData, weight: parseFloat(e.target.value) })}
                            placeholder="45.5"
                        />
                    </Box>

                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label>Complaint/Symptoms *</Label>
                        <Textarea
                            value={formData.complaint}
                            onChange={(e) => setFormData({ ...formData, complaint: e.target.value })}
                            placeholder="What is the student complaining about?"
                            rows={3}
                        />
                    </Box>

                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label>Diagnosis</Label>
                        <Textarea
                            value={formData.diagnosis}
                            onChange={(e) => setFormData({ ...formData, diagnosis: e.target.value })}
                            placeholder="Medical diagnosis"
                            rows={2}
                        />
                    </Box>

                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label>Treatment Given</Label>
                        <Textarea
                            value={formData.treatment}
                            onChange={(e) => setFormData({ ...formData, treatment: e.target.value })}
                            placeholder="Treatment provided"
                            rows={2}
                        />
                    </Box>

                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label>Prescription</Label>
                        <Textarea
                            value={formData.prescription}
                            onChange={(e) => setFormData({ ...formData, prescription: e.target.value })}
                            placeholder="Medications prescribed"
                            rows={2}
                        />
                    </Box>

                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label>Referred To (if applicable)</Label>
                        <Input
                            value={formData.referred_to}
                            onChange={(e) => setFormData({ ...formData, referred_to: e.target.value })}
                            placeholder="e.g., Nairobi Hospital"
                        />
                    </Box>

                    <Box sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}>
                        <Checkbox
                            id="return_to_class"
                            checked={formData.return_to_class}
                            onCheckedChange={(checked) => setFormData({ ...formData, return_to_class: checked as boolean })}
                        />
                        <Label htmlFor="return_to_class" sx={{ cursor: 'pointer' }}>
                            Student returned to class
                        </Label>
                    </Box>

                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label>Additional Notes</Label>
                        <Textarea
                            value={formData.notes}
                            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                            placeholder="Any additional information"
                            rows={2}
                        />
                    </Box>
                </Box>

                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
                    <Button onClick={handleSubmit} disabled={!formData.complaint}>
                        Record Visit
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
