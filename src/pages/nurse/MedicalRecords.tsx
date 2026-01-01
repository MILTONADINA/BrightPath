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
import { useMedicalRecords, useCreateMedicalRecord, useUpdateMedicalRecord, useDeleteMedicalRecord } from "@/hooks/use-medical-records";
import { useStudents } from "@/hooks/useStudents";
import { useToast } from "@/hooks/use-toast";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";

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
        <div className="space-y-6">
            <PageHeader
                title="Student Medical Records"
                description="Manage health information and emergency contacts"
            />

            <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle>Records Database</CardTitle>
                    <Dialog open={isDialogOpen} onOpenChange={(open) => {
                        setIsDialogOpen(open);
                        if (!open) resetForm();
                    }}>
                        <DialogTrigger asChild>
                            <Button>
                                <AddIcon className="h-4 w-4 mr-2" />
                                Add Record
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-[600px]">
                            <DialogHeader>
                                <DialogTitle>{editingRecord ? "Edit Medical Record" : "New Medical Record"}</DialogTitle>
                            </DialogHeader>
                            <div className="grid gap-4 py-4">
                                <div className="grid gap-2">
                                    <Label>Student</Label>
                                    <select
                                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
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
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="grid gap-2">
                                        <Label>Blood Group</Label>
                                        <Input
                                            value={formData.blood_group}
                                            onChange={(e) => setFormData({ ...formData, blood_group: e.target.value })}
                                            placeholder="e.g. O+"
                                        />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label>Genotype</Label>
                                        <Input
                                            value={formData.genotype}
                                            onChange={(e) => setFormData({ ...formData, genotype: e.target.value })}
                                            placeholder="e.g. AA"
                                        />
                                    </div>
                                </div>
                                <div className="grid gap-2">
                                    <Label>Known Allergies</Label>
                                    <Input
                                        value={formData.known_allergies}
                                        onChange={(e) => setFormData({ ...formData, known_allergies: e.target.value })}
                                        placeholder="Separate with commas"
                                    />
                                </div>
                                <div className="grid gap-2">
                                    <Label>Medical Conditions</Label>
                                    <Input
                                        value={formData.medical_conditions}
                                        onChange={(e) => setFormData({ ...formData, medical_conditions: e.target.value })}
                                        placeholder="Chronic conditions to monitor"
                                    />
                                </div>
                                <div className="grid gap-2">
                                    <Label>Current Medications</Label>
                                    <Input
                                        value={formData.current_medications}
                                        onChange={(e) => setFormData({ ...formData, current_medications: e.target.value })}
                                    />
                                </div>
                                <div className="grid gap-2">
                                    <Label>Emergency Contact</Label>
                                    <Input
                                        value={formData.emergency_medical_contact}
                                        onChange={(e) => setFormData({ ...formData, emergency_medical_contact: e.target.value })}
                                        placeholder="Name and Phone Number"
                                    />
                                </div>
                                <Button onClick={handleSave} className="w-full mt-4">
                                    {editingRecord ? "Update Record" : "Save Record"}
                                </Button>
                            </div>
                        </DialogContent>
                    </Dialog>
                </CardHeader>
                <CardContent>
                    <div className="mb-4 relative">
                        <SearchIcon className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Search records..."
                            className="pl-10"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>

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
                                    <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                                        No records found
                                    </TableCell>
                                </TableRow>
                            ) : (
                                filteredRecords?.map((record) => {
                                    const student = students?.find(s => s.id === record.student_id);
                                    return (
                                        <TableRow key={record.id}>
                                            <TableCell className="font-medium">
                                                {student?.profiles?.full_name || "Unknown"}
                                                <div className="text-xs text-muted-foreground">{student?.admission_number}</div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex gap-2">
                                                    {record.blood_group && <Badge variant="outline">{record.blood_group}</Badge>}
                                                    {record.genotype && <Badge variant="secondary">{record.genotype}</Badge>}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                {record.medical_conditions ? (
                                                    <span className="text-destructive font-medium flex items-center gap-1">
                                                        <WarningIcon className="h-3 w-3" />
                                                        {record.medical_conditions}
                                                    </span>
                                                ) : (
                                                    <span className="text-muted-foreground">-</span>
                                                )}
                                            </TableCell>
                                            <TableCell>{record.known_allergies || "-"}</TableCell>
                                            <TableCell>
                                                <div className="flex gap-2">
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
                                                        <EditIcon className="h-4 w-4" />
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        onClick={() => handleDelete(record.student_id)}
                                                    >
                                                        <DeleteIcon className="h-4 w-4" />
                                                    </Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    );
                                })
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}
