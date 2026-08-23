import { useState } from "react";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import SearchIcon from "@mui/icons-material/Search";
import WarningIcon from "@mui/icons-material/Warning";

import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useMedicalRecords, useCreateMedicalRecord, useUpdateMedicalRecord, useDeleteMedicalRecord } from "@/hooks/useMedicalRecords";
import { useStudents } from "@/hooks/useStudents";
import { useToast } from "@/hooks/useToast";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ErrorState } from "@/components/shared/ErrorState";
import Box from "@mui/material/Box";
import { MedicalRecordFormDialog, MedicalFormData } from "./MedicalRecordFormDialog";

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
    const [formData, setFormData] = useState<MedicalFormData>({
        blood_group: "",
        genotype: "",
        known_allergies: "",
        current_medications: "",
        medical_conditions: "",
        emergency_medical_contact: ""
    });

    const { data: records, isLoading: recordsLoading, error: recordsError, refetch: refetchRecords } = useMedicalRecords();
    const { data: students, isLoading: studentsLoading, error: studentsError, refetch: refetchStudents } = useStudents();

    const createMutation = useCreateMedicalRecord();
    const updateMutation = useUpdateMedicalRecord();
    const deleteMutation = useDeleteMedicalRecord();

    const handleSave = () => {
        if (!selectedStudentId) {
            toast({ title: "Error", description: "Please select a student", variant: "destructive" });
            return;
        }

        // Drop empty-string fields so optional backend enums (blood_group,
        // genotype) validate — an "" value fails @IsEnum and 400s the request.
        // Sending undefined (omitted) lets the optional validators pass.
        const cleanedData = Object.fromEntries(
            Object.entries(formData).filter(([, value]) => value !== "")
        ) as Partial<MedicalFormData>;

        if (editingRecord) {
            updateMutation.mutate({
                studentId: selectedStudentId,
                data: cleanedData
            }, {
                onSuccess: () => {
                    setIsDialogOpen(false);
                    resetForm();
                }
            });
        } else {
            createMutation.mutate({
                student_id: selectedStudentId,
                ...cleanedData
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
            `${student?.first_name ?? ""} ${student?.last_name ?? ""}`.toLowerCase().includes(searchLower) ||
            record.medical_conditions?.toLowerCase().includes(searchLower) ||
            record.known_allergies?.toLowerCase().includes(searchLower)
        );
    });

    if (recordsLoading || studentsLoading) return <LoadingSpinner />;

    // INV-TRUTH-001: a failed records OR student-directory read must not become
    // a blank clinical table or a genuinely empty patient selector. A FAILED
    // records query used to fall straight through to the table with
    // `records === undefined`. That silently rendered the "Records Database"
    // card as column headers over an empty <TableBody> — no rows, no empty
    // state, no error (see the `?? 0` note at the ternary below for why the
    // "No records found" row was skipped). On a clinical screen a blank table
    // reads as "this cohort has no allergies / conditions / blood groups on
    // file", which is the most dangerous possible way to render a fetch
    // failure. Fail loudly with a retry instead.
    const readError = recordsError ?? studentsError;
    if (readError) {
        return (
            <ErrorState
                error={readError}
                title="Failed to load medical records"
                message="Medical records could not be loaded. Do not treat this as an empty record set — retry or contact support."
                retry={() => { void Promise.all([refetchRecords(), refetchStudents()]); }}
            />
        );
    }

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <PageHeader
                title="Student Medical Records"
                description="Manage health information and emergency contacts"
            />

            <Card>
                <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <CardTitle>Records Database</CardTitle>
                    <MedicalRecordFormDialog
                        open={isDialogOpen}
                        onOpenChange={(open) => {
                            setIsDialogOpen(open);
                            if (!open) resetForm();
                        }}
                        editing={!!editingRecord}
                        formData={formData}
                        onFormDataChange={setFormData}
                        selectedStudentId={selectedStudentId}
                        onStudentChange={setSelectedStudentId}
                        students={students}
                        onSave={handleSave}
                    />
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
                            {/* `?? 0` is load-bearing. `filteredRecords` is undefined
                                whenever `records` is (the query is `enabled: !!tenant_id`,
                                so a missing tenant context leaves data undefined with NO
                                error and isLoading false). `undefined?.length === 0` is
                                false, so the old ternary took the ELSE branch and
                                `undefined?.map()` rendered nothing at all — an empty body
                                instead of the empty-state row. */}
                            {(filteredRecords?.length ?? 0) === 0 ? (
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
                                                {student ? `${student.first_name} ${student.last_name}` : "Unknown"}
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
                                                        aria-label={`Edit ${student ? `${student.first_name} ${student.last_name}` : "record"}`}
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
                                                        aria-label={`Delete ${student ? `${student.first_name} ${student.last_name}` : "record"}`}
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
