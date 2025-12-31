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

export function ClinicManagementPage() {
    const [visitDialogOpen, setVisitDialogOpen] = useState(false);
    const [immunizationDialogOpen, setImmunizationDialogOpen] = useState(false);

    const { data: visits } = useClinicVisits({});

    return (
        <div className="space-y-6 p-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-bold flex items-center gap-2">
                        <FavoriteIcon className="h-8 w-8 text-red-500" />
                        School Clinic
                    </h1>
                    <p className="text-muted-foreground">Health services and medical records</p>
                </div>
                <div className="space-x-2">
                    <Button variant="outline" onClick={() => setImmunizationDialogOpen(true)}>
                        <VaccinesIcon className="mr-2 h-4 w-4" />
                        Record Immunization
                    </Button>
                    <Button onClick={() => setVisitDialogOpen(true)}>
                        <AssignmentIcon className="mr-2 h-4 w-4" />
                        New Clinic Visit
                    </Button>
                </div>
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="text-sm font-medium text-muted-foreground">Today's Visits</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">
                            {visits?.filter(v => new Date(v.visit_date).toDateString() === new Date().toDateString()).length || 0}
                        </div>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="text-sm font-medium text-muted-foreground">Returned to Class</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-green-600">
                            {visits?.filter(v => v.return_to_class).length || 0}
                        </div>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="text-sm font-medium text-muted-foreground">Referrals</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-orange-600">
                            {visits?.filter(v => v.referred_to).length || 0}
                        </div>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="text-sm font-medium text-muted-foreground">Total Visits (30 days)</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{visits?.length || 0}</div>
                    </CardContent>
                </Card>
            </div>

            {/* Recent Visits */}
            <Card>
                <CardHeader>
                    <CardTitle>Recent Clinic Visits</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="space-y-3">
                        {visits?.slice(0, 10).map((visit) => (
                            <div key={visit.id} className="flex items-start justify-between p-4 rounded-lg border">
                                <div className="flex-1">
                                    <div className="flex items-center gap-2 mb-1">
                                        <h4 className="font-semibold">
                                            {visit.students?.first_name} {visit.students?.last_name}
                                        </h4>
                                        <Badge variant={visit.return_to_class ? 'default' : 'destructive'}>
                                            {visit.return_to_class ? 'Returned to Class' : 'Stayed in Clinic'}
                                        </Badge>
                                    </div>
                                    <p className="text-sm text-muted-foreground mb-2">
                                        {visit.complaint}
                                    </p>
                                    {visit.diagnosis && (
                                        <p className="text-sm"><strong>Diagnosis:</strong> {visit.diagnosis}</p>
                                    )}
                                    {visit.treatment && (
                                        <p className="text-sm"><strong>Treatment:</strong> {visit.treatment}</p>
                                    )}
                                </div>
                                <div className="text-right text-sm text-muted-foreground">
                                    <div>{format(new Date(visit.visit_date), 'MMM dd, yyyy')}</div>
                                    <div>{visit.visit_time}</div>
                                </div>
                            </div>
                        ))}
                    </div>
                </CardContent>
            </Card>

            <RecordClinicVisitDialog open={visitDialogOpen} onOpenChange={setVisitDialogOpen} />
            <RecordImmunizationDialog open={immunizationDialogOpen} onOpenChange={setImmunizationDialogOpen} />
        </div>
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
            <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Record Clinic Visit</DialogTitle>
                    <DialogDescription>Document a student's visit to the school clinic</DialogDescription>
                </DialogHeader>

                <div className="space-y-4">
                    <div className="space-y-2">
                        <Label>Student</Label>
                        <Input placeholder="Search student..." />
                        {/* Should be a proper student selector component */}
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label>Temperature (°C)</Label>
                            <Input
                                type="number"
                                step="0.1"
                                value={formData.temperature || ''}
                                onChange={(e) => setFormData({ ...formData, temperature: parseFloat(e.target.value) })}
                                placeholder="37.0"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Blood Pressure</Label>
                            <Input
                                value={formData.blood_pressure}
                                onChange={(e) => setFormData({ ...formData, blood_pressure: e.target.value })}
                                placeholder="120/80"
                            />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label>Weight (kg)</Label>
                        <Input
                            type="number"
                            step="0.1"
                            value={formData.weight || ''}
                            onChange={(e) => setFormData({ ...formData, weight: parseFloat(e.target.value) })}
                            placeholder="45.5"
                        />
                    </div>

                    <div className="space-y-2">
                        <Label>Complaint/Symptoms *</Label>
                        <Textarea
                            value={formData.complaint}
                            onChange={(e) => setFormData({ ...formData, complaint: e.target.value })}
                            placeholder="What is the student complaining about?"
                            rows={3}
                        />
                    </div>

                    <div className="space-y-2">
                        <Label>Diagnosis</Label>
                        <Textarea
                            value={formData.diagnosis}
                            onChange={(e) => setFormData({ ...formData, diagnosis: e.target.value })}
                            placeholder="Medical diagnosis"
                            rows={2}
                        />
                    </div>

                    <div className="space-y-2">
                        <Label>Treatment Given</Label>
                        <Textarea
                            value={formData.treatment}
                            onChange={(e) => setFormData({ ...formData, treatment: e.target.value })}
                            placeholder="Treatment provided"
                            rows={2}
                        />
                    </div>

                    <div className="space-y-2">
                        <Label>Prescription</Label>
                        <Textarea
                            value={formData.prescription}
                            onChange={(e) => setFormData({ ...formData, prescription: e.target.value })}
                            placeholder="Medications prescribed"
                            rows={2}
                        />
                    </div>

                    <div className="space-y-2">
                        <Label>Referred To (if applicable)</Label>
                        <Input
                            value={formData.referred_to}
                            onChange={(e) => setFormData({ ...formData, referred_to: e.target.value })}
                            placeholder="e.g., Nairobi Hospital"
                        />
                    </div>

                    <div className="flex items-center space-x-2">
                        <Checkbox
                            id="return_to_class"
                            checked={formData.return_to_class}
                            onCheckedChange={(checked) => setFormData({ ...formData, return_to_class: checked as boolean })}
                        />
                        <Label htmlFor="return_to_class" className="cursor-pointer">
                            Student returned to class
                        </Label>
                    </div>

                    <div className="space-y-2">
                        <Label>Additional Notes</Label>
                        <Textarea
                            value={formData.notes}
                            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                            placeholder="Any additional information"
                            rows={2}
                        />
                    </div>
                </div>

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
            <DialogContent className="max-w-2xl">
                <DialogHeader>
                    <DialogTitle>Record Immunization/Vaccination</DialogTitle>
                    <DialogDescription>Document a student's vaccination</DialogDescription>
                </DialogHeader>

                <div className="space-y-4">
                    <div className="space-y-2">
                        <Label>Student</Label>
                        <Input placeholder="Search student..." />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label>Vaccine Name *</Label>
                            <Input
                                value={formData.vaccine_name}
                                onChange={(e) => setFormData({ ...formData, vaccine_name: e.target.value })}
                                placeholder="e.g., COVID-19, Measles, BCG"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Vaccine Code</Label>
                            <Input
                                value={formData.vaccine_code}
                                onChange={(e) => setFormData({ ...formData, vaccine_code: e.target.value })}
                                placeholder="e.g., CVX-208"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label>Dose Number</Label>
                            <Input
                                type="number"
                                value={formData.dose_number}
                                onChange={(e) => setFormData({ ...formData, dose_number: parseInt(e.target.value) })}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Administration Date *</Label>
                            <Input
                                type="date"
                                value={formData.administration_date}
                                onChange={(e) => setFormData({ ...formData, administration_date: e.target.value })}
                            />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label>Next Dose Date (if applicable)</Label>
                        <Input
                            type="date"
                            value={formData.next_dose_date}
                            onChange={(e) => setFormData({ ...formData, next_dose_date: e.target.value })}
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label>Administered By</Label>
                            <Input
                                value={formData.administered_by}
                                onChange={(e) => setFormData({ ...formData, administered_by: e.target.value })}
                                placeholder="Healthcare provider name"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Clinic/Facility</Label>
                            <Input
                                value={formData.clinic_facility}
                                onChange={(e) => setFormData({ ...formData, clinic_facility: e.target.value })}
                                placeholder="Facility name"
                            />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label>Batch Number</Label>
                        <Input
                            value={formData.batch_number}
                            onChange={(e) => setFormData({ ...formData, batch_number: e.target.value })}
                            placeholder="Vaccine batch/lot number"
                        />
                    </div>

                    <div className="space-y-2">
                        <Label>Side Effects (if any)</Label>
                        <Textarea
                            value={formData.side_effects}
                            onChange={(e) => setFormData({ ...formData, side_effects: e.target.value })}
                            placeholder="Document any adverse reactions"
                            rows={3}
                        />
                    </div>
                </div>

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
