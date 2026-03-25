/**
 * Clinic & Health Services UI Components
 * 
 * Student health management and clinic visit recording
 */

import { useState } from 'react';
import AssignmentIcon from "@mui/icons-material/Assignment";
import ErrorIcon from "@mui/icons-material/Error";
import FavoriteIcon from "@mui/icons-material/Favorite";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import VaccinesIcon from "@mui/icons-material/Vaccines";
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
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Checkbox } from '@/components/ui/checkbox';
import {
    useClinicVisits,
    useRecordClinicVisit,
    useImmunizationRecords,
    useRecordImmunization,
    useStudentHealthProfile,
} from '@/hooks/queries/useAdvancedFeatures';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { Box } from "@mui/material";

export function ClinicManagementPage() {
    const [visitDialogOpen, setVisitDialogOpen] = useState(false);
    const [immunizationDialogOpen, setImmunizationDialogOpen] = useState(false);

    const { data: visits } = useClinicVisits({});

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, p: 3 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                    <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
                        <FavoriteIcon sx={{ height: 32, width: 32, color: 'error.main' }} />
                        School Clinic
                    </Box>
                    <Box component="p" sx={{ color: 'text.secondary' }}>Health services and medical records</Box>
                </div>
                <Box sx={{ display: 'flex', flexDirection: 'row', gap: 1 }}>
                    <Button variant="outline" onClick={() => setImmunizationDialogOpen(true)}>
                        <VaccinesIcon sx={{ mr: 1, height: 16, width: 16 }} />
                        Record Immunization
                    </Button>
                    <Button onClick={() => setVisitDialogOpen(true)}>
                        <AssignmentIcon sx={{ mr: 1, height: 16, width: 16 }} />
                        New Clinic Visit
                    </Button>
                </Box>
            </Box>

            {/* Quick Stats */}
            <Box sx={{ display: 'grid', gridTemplateColumns: { md: 'repeat(4, 1fr)' }, gap: 2 }}>
                <Card>
                    <CardHeader sx={{ pb: 1.5 }}>
                        <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Today's Visits</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                            {visits?.filter(v => new Date(v.visit_date).toDateString() === new Date().toDateString()).length || 0}
                        </Box>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader sx={{ pb: 1.5 }}>
                        <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Returned to Class</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'success.main' }}>
                            {visits?.filter(v => v.return_to_class).length || 0}
                        </Box>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader sx={{ pb: 1.5 }}>
                        <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Referrals</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'warning.main' }}>
                            {visits?.filter(v => v.referred_to).length || 0}
                        </Box>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader sx={{ pb: 1.5 }}>
                        <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Total Visits (30 days)</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{visits?.length || 0}</Box>
                    </CardContent>
                </Card>
            </Box>

            {/* Recent Visits */}
            <Card>
                <CardHeader>
                    <CardTitle>Recent Clinic Visits</CardTitle>
                </CardHeader>
                <CardContent>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                        {visits?.slice(0, 10).map((visit) => (
                            <Box key={visit.id} sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', p: 2, borderRadius: 2, border: 1, borderColor: 'divider' }}>
                                <Box sx={{ flex: 1 }}>
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                                        <Box component="h4" sx={{ fontWeight: 600 }}>
                                            {visit.students?.first_name} {visit.students?.last_name}
                                        </Box>
                                        <Badge variant={visit.return_to_class ? 'default' : 'destructive'}>
                                            {visit.return_to_class ? 'Returned to Class' : 'Stayed in Clinic'}
                                        </Badge>
                                    </Box>
                                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1 }}>
                                        {visit.complaint}
                                    </Box>
                                    {visit.diagnosis && (
                                        <Box component="p" sx={{ fontSize: '0.875rem' }}><strong>Diagnosis:</strong> {visit.diagnosis}</Box>
                                    )}
                                    {visit.treatment && (
                                        <Box component="p" sx={{ fontSize: '0.875rem' }}><strong>Treatment:</strong> {visit.treatment}</Box>
                                    )}
                                </Box>
                                <Box sx={{ textAlign: 'right', fontSize: '0.875rem', color: 'text.secondary' }}>
                                    <div>{format(new Date(visit.visit_date), 'MMM dd, yyyy')}</div>
                                    <div>{visit.visit_time}</div>
                                </Box>
                            </Box>
                        ))}
                    </Box>
                </CardContent>
            </Card>

            <RecordClinicVisitDialog open={visitDialogOpen} onOpenChange={setVisitDialogOpen} />
            <RecordImmunizationDialog open={immunizationDialogOpen} onOpenChange={setImmunizationDialogOpen} />
        </Box>
    );
}

function RecordClinicVisitDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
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

function RecordImmunizationDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
    const [formData, setFormData] = useState({
        student_id: '',
        vaccine_name: '',
        vaccine_code: '',
        dose_number: 1,
        administration_date: new Date().toISOString().split('T')[0],
        next_dose_date: '',
        administered_by: '',
        clinic_facility: '',
        batch_number: '',
        side_effects: '',
    });

    const recordMutation = useRecordImmunization();

    const handleSubmit = async () => {
        await recordMutation.mutateAsync(formData);
        toast.success('Immunization recorded successfully!');
        onOpenChange(false);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent sx={{ maxWidth: '2xl' }}>
                <DialogHeader>
                    <DialogTitle>Record Immunization/Vaccination</DialogTitle>
                    <DialogDescription>Document a student's vaccination</DialogDescription>
                </DialogHeader>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label>Student</Label>
                        <Input placeholder="Search student..." />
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
                                value={formData.dose_number}
                                onChange={(e) => setFormData({ ...formData, dose_number: parseInt(e.target.value) })}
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
                    <Button onClick={handleSubmit} disabled={!formData.vaccine_name || !formData.administration_date}>
                        Record Immunization
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
