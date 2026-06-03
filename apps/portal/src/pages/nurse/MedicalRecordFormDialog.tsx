import Box from "@mui/material/Box";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import AddIcon from "@mui/icons-material/Add";

export interface MedicalFormData {
    blood_group: string;
    genotype: string;
    known_allergies: string;
    current_medications: string;
    medical_conditions: string;
    emergency_medical_contact: string;
}

interface StudentOption {
    id: string;
    admission_number?: string;
    profiles?: { full_name?: string };
}

interface MedicalRecordFormDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    editing: boolean;
    formData: MedicalFormData;
    onFormDataChange: (data: MedicalFormData) => void;
    selectedStudentId: string;
    onStudentChange: (studentId: string) => void;
    students: StudentOption[] | undefined;
    onSave: () => void;
}

export function MedicalRecordFormDialog({
    open,
    onOpenChange,
    editing,
    formData,
    onFormDataChange,
    selectedStudentId,
    onStudentChange,
    students,
    onSave,
}: MedicalRecordFormDialogProps) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogTrigger asChild>
                <Button>
                    <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
                    Add Record
                </Button>
            </DialogTrigger>
            <DialogContent sx={{ maxWidth: { sm: '600px' } }}>
                <DialogHeader>
                    <DialogTitle>{editing ? "Edit Medical Record" : "New Medical Record"}</DialogTitle>
                </DialogHeader>
                <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
                    <Box sx={{ display: 'grid', gap: 1 }}>
                        <Label>Student</Label>
                        <select
                            sx={{ display: 'flex', height: 40, width: '100%', borderRadius: 1, border: 1, borderColor: 'divider', bgcolor: 'background.default', px: 1.5, py: 1, fontSize: '0.875rem' }}
                            value={selectedStudentId}
                            onChange={(e) => onStudentChange(e.target.value)}
                            disabled={editing}
                        >
                            <option value="">Select a student...</option>
                            {students?.map(student => (
                                <option key={student.id} value={student.id}>
                                    {student.profiles?.full_name} ({student.admission_number})
                                </option>
                            ))}
                        </select>
                    </Box>
                    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                        <Box sx={{ display: 'grid', gap: 1 }}>
                            <Label>Blood Group</Label>
                            <Input
                                value={formData.blood_group}
                                onChange={(e) => onFormDataChange({ ...formData, blood_group: e.target.value })}
                                placeholder="e.g. O+"
                            />
                        </Box>
                        <Box sx={{ display: 'grid', gap: 1 }}>
                            <Label>Genotype</Label>
                            <Input
                                value={formData.genotype}
                                onChange={(e) => onFormDataChange({ ...formData, genotype: e.target.value })}
                                placeholder="e.g. AA"
                            />
                        </Box>
                    </Box>
                    <Box sx={{ display: 'grid', gap: 1 }}>
                        <Label>Known Allergies</Label>
                        <Input
                            value={formData.known_allergies}
                            onChange={(e) => onFormDataChange({ ...formData, known_allergies: e.target.value })}
                            placeholder="Separate with commas"
                        />
                    </Box>
                    <Box sx={{ display: 'grid', gap: 1 }}>
                        <Label>Medical Conditions</Label>
                        <Input
                            value={formData.medical_conditions}
                            onChange={(e) => onFormDataChange({ ...formData, medical_conditions: e.target.value })}
                            placeholder="Chronic conditions to monitor"
                        />
                    </Box>
                    <Box sx={{ display: 'grid', gap: 1 }}>
                        <Label>Current Medications</Label>
                        <Input
                            value={formData.current_medications}
                            onChange={(e) => onFormDataChange({ ...formData, current_medications: e.target.value })}
                        />
                    </Box>
                    <Box sx={{ display: 'grid', gap: 1 }}>
                        <Label>Emergency Contact</Label>
                        <Input
                            value={formData.emergency_medical_contact}
                            onChange={(e) => onFormDataChange({ ...formData, emergency_medical_contact: e.target.value })}
                            placeholder="Name and Phone Number"
                        />
                    </Box>
                    <Button onClick={onSave} sx={{ width: '100%', mt: 2 }}>
                        {editing ? "Update Record" : "Save Record"}
                    </Button>
                </Box>
            </DialogContent>
        </Dialog>
    );
}
