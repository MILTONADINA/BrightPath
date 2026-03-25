import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import DescriptionIcon from "@mui/icons-material/Description";
import EditIcon from "@mui/icons-material/Edit";
import SearchIcon from "@mui/icons-material/Search";
import WarningIcon from "@mui/icons-material/Warning";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { useMedicalRecords, useCreateMedicalRecord, useUpdateMedicalRecord, useDeleteMedicalRecord } from "@/hooks/useMedicalRecords";
import { useStudents } from "@/hooks/useStudents";
import { useToast } from "@/hooks/useToast";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import Box from "@mui/material/Box";

// Type definitions
interface MedicalRecord {
    id: string;
    student_id: string;
    blood_group?: string;
    genotype?: string;
    known_allergies?: string;
    current_medications?: string;
    medical_conditions?: string;
    emergency_medical_contact?: string;
}

export default function MedicalRecords() {
    const { toast } = useToast();
    const [searchTerm, setSearchTerm] = useState("");
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [selectedStudentId, setSelectedStudentId] = useState<string>("");
    const [editingRecord, setEditingRecord] = useState<MedicalRecord | null>(null);

    // Form State
    const [formData, setFormData] = useState({
        blood_group: "",
        genotype: "",
        known_allergies: "",
        current_medications: "",
        medical_conditions: "",
        emergency_medical_contact: ""
    });

    const { data: records, isLoading: recordsLoading } = useMedicalRecords();
    const { data: students, isLoading: studentsLoading } = useStudents();

    const createMutation = useCreateMedicalRecord();
    const updateMutation = useUpdateMedicalRecord();
    const deleteMutation = useDeleteMedicalRecord();

    const handleSave = () => {
        if (!selectedStudentId) {
            toast({ title: "Error", description: "Please select a student", variant: "destructive" });
            return;
        }

        if (editingRecord) {
            updateMutation.mutate({
                studentId: selectedStudentId,
                data: formData
            }, {
                onSuccess: () => {
                    setIsDialogOpen(false);
                    resetForm();
                }
            });
        } else {
            createMutation.mutate({
                student_id: selectedStudentId,
                ...formData
            } as Omit<MedicalRecord, 'id'>, {
                onSuccess: () => {
                    setIsDialogOpen(false);
                    resetForm();
                }
            });
        }
    };

    const handleDelete = (studentId: string) => {
        if (confirm("Are you sure you want to delete this medical record?")) {
            deleteMutation.mutate(studentId);
        }
    };

    const resetForm = () => {
        setFormData({
            blood_group: "",
            genotype: "",
            known_allergies: "",
            current_medications: "",
            medical_conditions: "",
            emergency_medical_contact: ""
        });
        setEditingRecord(null);
        setSelectedStudentId("");
    };

    const filteredRecords = records?.filter(record => {
        const student = students?.find(s => s.id === record.student_id);
        const searchLower = searchTerm.toLowerCase();
        return (
            student?.profiles?.full_name?.toLowerCase().includes(searchLower) ||
            record.medical_conditions?.toLowerCase().includes(searchLower) ||
            record.known_allergies?.toLowerCase().includes(searchLower)
        );
    });

    if (recordsLoading || studentsLoading) return <LoadingSpinner />;

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <PageHeader
                title="Student Medical Records"
                description="Manage health information and emergency contacts"
            />

            <Card>
                <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <CardTitle>Records Database</CardTitle>
                    <Dialog open={isDialogOpen} onOpenChange={(open) => {
                        setIsDialogOpen(open);
                        if (!open) resetForm();
                    }}>
                        <DialogTrigger asChild>
                            <Button>
                                <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
                                Add Record
                            </Button>
                        </DialogTrigger>
                        <DialogContent sx={{ maxWidth: { sm: '600px' } }}>
                            <DialogHeader>
                                <DialogTitle>{editingRecord ? "Edit Medical Record" : "New Medical Record"}</DialogTitle>
                            </DialogHeader>
                            <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
                                <Box sx={{ display: 'grid', gap: 1 }}>
                                    <Label>Student</Label>
                                    <select
                                        sx={{ display: 'flex', height: 40, width: '100%', borderRadius: 1, border: 1, borderColor: 'divider', bgcolor: 'background.default', px: 1.5, py: 1, fontSize: '0.875rem' }}
                                        value={selectedStudentId}
                                        onChange={(e) => setSelectedStudentId(e.target.value)}
                                        disabled={!!editingRecord}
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
                                            onChange={(e) => setFormData({ ...formData, blood_group: e.target.value })}
                                            placeholder="e.g. O+"
                                        />
                                    </Box>
                                    <Box sx={{ display: 'grid', gap: 1 }}>
                                        <Label>Genotype</Label>
                                        <Input
                                            value={formData.genotype}
                                            onChange={(e) => setFormData({ ...formData, genotype: e.target.value })}
                                            placeholder="e.g. AA"
                                        />
                                    </Box>
                                </Box>
                                <Box sx={{ display: 'grid', gap: 1 }}>
                                    <Label>Known Allergies</Label>
                                    <Input
                                        value={formData.known_allergies}
                                        onChange={(e) => setFormData({ ...formData, known_allergies: e.target.value })}
                                        placeholder="Separate with commas"
                                    />
                                </Box>
                                <Box sx={{ display: 'grid', gap: 1 }}>
                                    <Label>Medical Conditions</Label>
                                    <Input
                                        value={formData.medical_conditions}
                                        onChange={(e) => setFormData({ ...formData, medical_conditions: e.target.value })}
                                        placeholder="Chronic conditions to monitor"
                                    />
                                </Box>
                                <Box sx={{ display: 'grid', gap: 1 }}>
                                    <Label>Current Medications</Label>
                                    <Input
                                        value={formData.current_medications}
                                        onChange={(e) => setFormData({ ...formData, current_medications: e.target.value })}
                                    />
                                </Box>
                                <Box sx={{ display: 'grid', gap: 1 }}>
                                    <Label>Emergency Contact</Label>
                                    <Input
                                        value={formData.emergency_medical_contact}
                                        onChange={(e) => setFormData({ ...formData, emergency_medical_contact: e.target.value })}
                                        placeholder="Name and Phone Number"
                                    />
                                </Box>
                                <Button onClick={handleSave} sx={{ width: '100%', mt: 2 }}>
                                    {editingRecord ? "Update Record" : "Save Record"}
                                </Button>
                            </Box>
                        </DialogContent>
                    </Dialog>
                </CardHeader>
                <CardContent>
                    <Box sx={{ mb: 2, position: 'relative' }}>
                        <SearchIcon sx={{ position: 'absolute', left: 12, top: 12, height: 16, width: 16, color: 'text.secondary' }} />
                        <Input
                            placeholder="Search records..."
                            sx={{ pl: 5 }}
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </Box>

                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Student</TableHead>
                                <TableHead>Blood/Geno</TableHead>
                                <TableHead>Conditions</TableHead>
                                <TableHead>Allergies</TableHead>
                                <TableHead>Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {filteredRecords?.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={5} sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                                        No records found
                                    </TableCell>
                                </TableRow>
                            ) : (
                                filteredRecords?.map((record) => {
                                    const student = students?.find(s => s.id === record.student_id);
                                    return (
                                        <TableRow key={record.id}>
                                            <TableCell sx={{ fontWeight: 500 }}>
                                                {student?.profiles?.full_name || "Unknown"}
                                                <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{student?.admission_number}</Box>
                                            </TableCell>
                                            <TableCell>
                                                <Box sx={{ display: 'flex', gap: 1 }}>
                                                    {record.blood_group && <Badge variant="outline">{record.blood_group}</Badge>}
                                                    {record.genotype && <Badge variant="secondary">{record.genotype}</Badge>}
                                                </Box>
                                            </TableCell>
                                            <TableCell>
                                                {record.medical_conditions ? (
                                                    <Box component="span" sx={{ color: 'error.main', fontWeight: 500, display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                                        <WarningIcon sx={{ height: 12, width: 12 }} />
                                                        {record.medical_conditions}
                                                    </Box>
                                                ) : (
                                                    <Box component="span" sx={{ color: 'text.secondary' }}>-</Box>
                                                )}
                                            </TableCell>
                                            <TableCell>{record.known_allergies || "-"}</TableCell>
                                            <TableCell>
                                                <Box sx={{ display: 'flex', gap: 1 }}>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        onClick={() => {
                                                            setSelectedStudentId(record.student_id);
                                                            setEditingRecord(record);
                                                            setFormData({
                                                                blood_group: record.blood_group || "",
                                                                genotype: record.genotype || "",
                                                                known_allergies: record.known_allergies || "",
                                                                current_medications: record.current_medications || "",
                                                                medical_conditions: record.medical_conditions || "",
                                                                emergency_medical_contact: record.emergency_medical_contact || ""
                                                            });
                                                            setIsDialogOpen(true);
                                                        }}
                                                    >
                                                        <EditIcon sx={{ height: 16, width: 16 }} />
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        onClick={() => handleDelete(record.student_id)}
                                                    >
                                                        <DeleteIcon sx={{ height: 16, width: 16 }} />
                                                    </Button>
                                                </Box>
                                            </TableCell>
                                        </TableRow>
                                    );
                                })
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </Box>
    );
}
