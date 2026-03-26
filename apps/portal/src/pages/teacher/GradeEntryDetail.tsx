/**
 * Grade Entry Detail Page
 * Actual grade input interface for a specific assessment, class, and subject
 * 
 * Data Model:
 * - assessments: id, name, type, max_marks, term_id (simple table)
 * - grades: assessment_id, student_id, class_id, subject_id, marks_obtained, remarks, etc.
 * - Uses class and subject from query params (passed from GradeEntry)
 */

import { useState, useEffect } from "react";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import PeopleIcon from "@mui/icons-material/People";
import SaveIcon from "@mui/icons-material/Save";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { toast } from "sonner";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { useAuth } from "@/contexts/AuthContext";
import { backendApi } from "@/lib/backend-api";
import { fetchAssessmentById } from "@/lib/api/grades";
import { fetchGradeRoster, saveGrades } from "@/lib/api/teacher";
import Box from "@mui/material/Box";

interface GradeEntry {
    student_id: string;
    student_name: string;
    admission_number: string;
    marks_obtained: string; // string for input handling
    remarks: string;
    is_modified: boolean;
    existing_grade_id: string | null;
}

export default function GradeEntryDetail() {
    const { assessmentId } = useParams<{ assessmentId: string }>();
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    const classId = searchParams.get("class");
    const subjectId = searchParams.get("subject");

    const [grades, setGrades] = useState<Record<string, GradeEntry>>({});

    // Check for missing params - but DON'T early return before hooks
    const hasMissingParams = !assessmentId || !classId || !subjectId;

    // Fetch Assessment Details via API service
    const { data: assessment, isLoading: assessmentLoading, error: assessmentError } = useQuery({
        queryKey: ["assessment-detail", assessmentId],
        queryFn: async () => {
            if (!assessmentId) return null;
            return fetchAssessmentById(assessmentId);
        },
        enabled: !!assessmentId,
    });

    // Fetch class and subject details
    const { data: classSubjectInfo } = useQuery({
        queryKey: ["class-subject-info", classId, subjectId],
        queryFn: async () => {
            if (!classId || !subjectId) return null;
            const [classResult, subjectResult] = await Promise.all([
                backendApi.get(`/classes/${classId}`),
                backendApi.get(`/subjects/${subjectId}`),
            ]);

            return {
                className: classResult.data?.name || "Unknown Class",
                subjectName: subjectResult.data?.name || "Unknown Subject",
                subjectCode: subjectResult.data?.code || "",
            };
        },
        enabled: !!classId && !!subjectId,
    });

    // Fetch Students in class + Existing Grades via API service
    const { data: rosterData, isLoading: rosterLoading, error: rosterError } = useQuery({
        queryKey: ["grade-roster", assessmentId, classId, subjectId, profile?.tenant_id],
        queryFn: async () => {
            if (!profile?.tenant_id || !assessmentId || !classId || !subjectId) return null;

            const roster = await fetchGradeRoster(profile.tenant_id, assessmentId, classId, subjectId);

            // Map API response to the expected shape
            const students = (roster.students || []).map(s => ({
                id: s.student_id || s.id,
                name: s.name || "Unknown",
                admNo: s.admission_number || "N/A",
                existingGrade: s.marks != null ? { id: s.id, student_id: s.student_id || s.id, marks_obtained: s.marks, remarks: s.grade || "" } : null,
            }));

            return {
                students,
                termId: "",
                gradeCount: students.filter(s => s.existingGrade).length,
            };
        },
        enabled: !!assessmentId && !!classId && !!subjectId && !!profile?.tenant_id,
    });

    // Initialize local state when data loads
    useEffect(() => {
        if (rosterData) {
            const initialGrades: Record<string, GradeEntry> = {};

            rosterData.students.forEach(student => {
                initialGrades[student.id] = {
                    student_id: student.id,
                    student_name: student.name,
                    admission_number: student.admNo,
                    marks_obtained: student.existingGrade?.marks_obtained?.toString() || "",
                    remarks: student.existingGrade?.remarks || "",
                    is_modified: false,
                    existing_grade_id: student.existingGrade?.id || null,
                };
            });
            setGrades(initialGrades);
        }
    }, [rosterData]);

    // Handle Input Changes
    const handleScoreChange = (studentId: string, value: string) => {
        setGrades(prev => ({
            ...prev,
            [studentId]: {
                ...prev[studentId],
                marks_obtained: value,
                is_modified: true,
            },
        }));
    };

    const handleRemarksChange = (studentId: string, value: string) => {
        setGrades(prev => ({
            ...prev,
            [studentId]: {
                ...prev[studentId],
                remarks: value,
                is_modified: true,
            },
        }));
    };

    // Save Mutation via API service
    const saveMutation = useMutation({
        mutationFn: async () => {
            if (!profile?.tenant_id || !assessmentId || !classId || !subjectId) {
                throw new Error("Missing required data");
            }

            const modifiedGrades = Object.values(grades).filter(g => g.is_modified && g.marks_obtained !== "");

            if (modifiedGrades.length === 0) return;

            await saveGrades(
                profile.tenant_id,
                assessmentId,
                classId,
                subjectId,
                rosterData?.termId || "",
                profile.id,
                assessment?.max_marks || 100,
                modifiedGrades.map(g => ({
                    student_id: g.student_id,
                    marks: Number(g.marks_obtained),
                    grade: g.remarks || undefined,
                }))
            );
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["grade-roster"] });
            queryClient.invalidateQueries({ queryKey: ["grade-status"] });
            toast.success("Grades saved successfully");

            // Reset modified flags
            setGrades(prev => {
                const next = { ...prev };
                Object.keys(next).forEach(key => {
                    next[key].is_modified = false;
                });
                return next;
            });
        },
        onError: (err: Error) => {
            toast.error(`Save failed: ${err.message}`);
        },
    });

    // NOW we can do early returns after all hooks are declared
    if (hasMissingParams) {
        return (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                <Alert variant="destructive">
                    <ErrorIcon sx={{ height: 16, width: 16 }} />
                    <AlertDescription>
                        Missing required parameters. Please go back and select class and subject.
                    </AlertDescription>
                </Alert>
                <Button onClick={() => navigate("/teacher/grade-entry")}>
                    <ArrowBackIcon sx={{ mr: 1, height: 16, width: 16 }} /> Back to Grade Entry
                </Button>
            </Box>
        );
    }

    const isLoading = assessmentLoading || rosterLoading;

    if (isLoading) {
        return (
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
                <LoadingSpinner />
            </Box>
        );
    }

    if (assessmentError || rosterError) {
        return (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, p: 3 }}>
                <Alert variant="destructive">
                    <ErrorIcon sx={{ height: 16, width: 16 }} />
                    <AlertDescription>
                        {(assessmentError as Error)?.message || (rosterError as Error)?.message || "Error loading data"}
                    </AlertDescription>
                </Alert>
                <Button onClick={() => navigate("/teacher/grade-entry")}>
                    <ArrowBackIcon sx={{ mr: 1, height: 16, width: 16 }} /> Back to Grade Entry
                </Button>
            </Box>
        );
    }

    if (!assessment) {
        return (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, p: 3 }}>
                <Alert>
                    <ErrorIcon sx={{ height: 16, width: 16 }} />
                    <AlertDescription>Assessment not found</AlertDescription>
                </Alert>
                <Button onClick={() => navigate("/teacher/grade-entry")}>
                    <ArrowBackIcon sx={{ mr: 1, height: 16, width: 16 }} /> Back to Grade Entry
                </Button>
            </Box>
        );
    }

    const modifiedCount = Object.values(grades).filter(g => g.is_modified).length;
    const enteredCount = Object.values(grades).filter(g => g.marks_obtained !== "").length;
    const totalStudents = rosterData?.students.length || 0;

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, pb: 10 }}>
            {/* Header */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Button variant="ghost" size="icon" onClick={() => navigate("/teacher/grade-entry")}>
                    <ArrowBackIcon sx={{ height: 20, width: 20 }} />
                </Button>
                <Box sx={{ flex: 1 }}>
                    <PageHeader
                        title={`Grade Entry: ${assessment.name}`}
                        description={`${classSubjectInfo?.subjectCode || ""} ${classSubjectInfo?.subjectName || "Subject"} • ${classSubjectInfo?.className || "Class"} • Max: ${assessment.max_marks} marks`}
                    />
                </Box>
                <Button
                    onClick={() => saveMutation.mutate()}
                    disabled={modifiedCount === 0 || saveMutation.isPending}
                    sx={{ gap: 1 }}
                >
                    <SaveIcon sx={{ height: 16, width: 16 }} />
                    {saveMutation.isPending ? "Saving..." : `Save ${modifiedCount > 0 ? `(${modifiedCount})` : ""}`}
                </Button>
            </Box>

            {/* Progress Card */}
            <Card>
                <CardContent sx={{ py: 2 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <PeopleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                                <Box component="span" sx={{ fontSize: '0.875rem' }}>{totalStudents} students</Box>
                            </Box>
                            <Badge variant={enteredCount === totalStudents ? "default" : "secondary"}>
                                {enteredCount === totalStudents ? (
                                    <><CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} /> Complete</>
                                ) : (
                                    <>{enteredCount}/{totalStudents} entered</>
                                )}
                            </Badge>
                        </Box>
                        <Badge variant="outline">{assessment.type}</Badge>
                    </Box>
                </CardContent>
            </Card>

            {/* Student List */}
            <Card>
                <CardHeader>
                    <CardTitle>Student Grades</CardTitle>
                    <CardDescription>
                        Enter marks for each student. Changes are not saved until you click Save.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {totalStudents === 0 ? (
                        <Box component="p" sx={{ color: 'text.secondary', py: 4, textAlign: 'center' }}>
                            No students enrolled in this class.
                        </Box>
                    ) : (
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                            {Object.values(grades).map((entry) => (
                                <Box
                                    key={entry.student_id} sx={{ gridTemplateColumns: { md: 'repeat(12, 1fr)' } ,  display: 'grid', gridTemplateColumns: 'repeat(1, minmax(0, 1fr))', gap: 2, p: 2, border: 1, borderColor: 'divider', borderRadius: '8px', alignItems: 'center' }}>
                                    <Box sx={{ gridColumn: { md: 'span 4' } }}>
                                        <Box component="p" sx={{ fontWeight: 500 }}>{entry.student_name}</Box>
                                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>ADM: {entry.admission_number}</Box>
                                    </Box>

                                    <Box sx={{ gridColumn: { md: 'span 3' } }}>
                                        <label sx={{ fontSize: '0.75rem', color: 'text.secondary', mb: 0.5, display: 'block' }}>
                                            Marks (Max {assessment.max_marks})
                                        </label>
                                        <Input
                                            type="number"
                                            min="0"
                                            max={assessment.max_marks}
                                            value={entry.marks_obtained}
                                            onChange={(e) => handleScoreChange(entry.student_id, e.target.value)}
                                            className={
                                                Number(entry.marks_obtained) > Number(assessment.max_marks)
                                                    ? "border-red-500"
                                                    : ""
                                            }
                                        />
                                        {Number(entry.marks_obtained) > Number(assessment.max_marks) && (
                                            <Box component="p" sx={{ fontSize: '0.75rem', color: 'error.main', mt: 0.5 }}>Exceeds max marks</Box>
                                        )}
                                    </Box>

                                    <Box sx={{ gridColumn: { md: 'span 5' } }}>
                                        <label sx={{ fontSize: '0.75rem', color: 'text.secondary', mb: 0.5, display: 'block' }}>
                                            Remarks (Optional)
                                        </label>
                                        <Input
                                            placeholder="Good work..."
                                            value={entry.remarks}
                                            onChange={(e) => handleRemarksChange(entry.student_id, e.target.value)}
                                        />
                                    </Box>
                                </Box>
                            ))}
                        </Box>
                    )}
                </CardContent>
            </Card>
        </Box>
    );
}
