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
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    BLOOD_GROUP_OPTIONS,
    GENOTYPE_OPTIONS,
} from "@/lib/constants/people";
import AddIcon from "@mui/icons-material/Add";
import {  } from "@mui/material";

// Select cannot hold an empty-string item value, so a sentinel represents "no
// selection". It is mapped back to "" on change; handleSave then strips the
// empty field so the optional backend enum validates (omitted, not "").
const NONE_VALUE = "__none__";

export interface MedicalFormData {
    blood_group: string;
    genotype: string;
    known_allergies: string;
    current_medications: string;
    medical_conditions: string;
    emergency_medical_contact: string;
}

// GET /students (STUDENTS_LIST_SELECT) returns flat identity scalars — there is
// no nested `profiles.full_name`. Match the real backend shape.
interface StudentOption {
    id: string;
    admission_number?: string;
    first_name?: string;
    last_name?: string;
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
                        <Box component="select"
                            sx={{ display: 'flex', height: 40, width: '100%', borderRadius: 1, border: 1, borderColor: 'divider', bgcolor: 'background.default', px: 1.5, py: 1, fontSize: '0.875rem' }}
                            value={selectedStudentId}
                            onChange={(e) => onStudentChange(e.target.value)}
                            disabled={editing}
                        >
                            <option value="">Select a student...</option>
                            {students?.map(student => (
                                <option key={student.id} value={student.id}>
                                    {`${student.first_name ?? ''} ${student.last_name ?? ''}`.trim() || 'Unknown'} ({student.admission_number ?? ''})
                                </option>
                            ))}
                        </Box>
                    </Box>
                    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                        <Box sx={{ display: 'grid', gap: 1 }}>
                            <Label>Blood Group</Label>
                            {/* Backend CreateMedicalRecordDto.blood_group @IsEnum(BloodGroup) — */}
                            {/* free text 400s. Constrain to the shared, backend-matching set. */}
                            <Select
                                value={formData.blood_group || NONE_VALUE}
                                onValueChange={(value) =>
                                    onFormDataChange({ ...formData, blood_group: value === NONE_VALUE ? "" : value })
                                }
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Select blood group" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value={NONE_VALUE}>None</SelectItem>
                                    {BLOOD_GROUP_OPTIONS.map((option) => (
                                        <SelectItem key={option.value} value={option.value}>
                                            {option.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </Box>
                        <Box sx={{ display: 'grid', gap: 1 }}>
                            <Label>Genotype</Label>
                            {/* Backend genotype @IsEnum(Genotype) — constrain to shared set. */}
                            <Select
                                value={formData.genotype || NONE_VALUE}
                                onValueChange={(value) =>
                                    onFormDataChange({ ...formData, genotype: value === NONE_VALUE ? "" : value })
                                }
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Select genotype" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value={NONE_VALUE}>None</SelectItem>
                                    {GENOTYPE_OPTIONS.map((option) => (
                                        <SelectItem key={option.value} value={option.value}>
                                            {option.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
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
