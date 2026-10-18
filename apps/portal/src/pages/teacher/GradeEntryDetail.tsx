/** Grade Entry Detail — grade input for a specific assessment, class, and subject */

import { useState, useEffect } from "react";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ErrorIcon from "@mui/icons-material/Error";
import SaveIcon from "@mui/icons-material/Save";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { GradeEntryStudentRow } from "./GradeEntryStudentRow";
import { GradeEntryProgressCard } from "./GradeEntryProgressCard";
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
                backendApi.get(`/academic/subjects/${subjectId}`),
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
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ["grade-roster"] });
            await queryClient.invalidateQueries({ queryKey: ["grade-status"] });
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
                <Button onClick={() => { void navigate("/teacher/grade-entry"); }}>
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

    const errorMessage = (assessmentError as Error)?.message || (rosterError as Error)?.message || (!assessment ? "Assessment not found" : null);
    if (errorMessage) {
        return (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, p: 3 }}>
                <Alert variant={assessmentError || rosterError ? "destructive" : undefined}>
                    <ErrorIcon sx={{ height: 16, width: 16 }} />
                    <AlertDescription>{errorMessage}</AlertDescription>
                </Alert>
                <Button onClick={() => { void navigate("/teacher/grade-entry"); }}>
                    <ArrowBackIcon sx={{ mr: 1, height: 16, width: 16 }} /> Back to Grade Entry
                </Button>
            </Box>
        );
    }

    if (!assessment) return null;

    const modifiedCount = Object.values(grades).filter(g => g.is_modified).length;
    const enteredCount = Object.values(grades).filter(g => g.marks_obtained !== "").length;
    const totalStudents = rosterData?.students.length || 0;

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, pb: 10 }}>
            {/* Header */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Button variant="ghost" size="icon" aria-label="Back" onClick={() => { void navigate("/teacher/grade-entry"); }}>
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
            <GradeEntryProgressCard
                totalStudents={totalStudents}
                enteredCount={enteredCount}
                assessmentType={assessment.type}
            />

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
                                <GradeEntryStudentRow
                                    key={entry.student_id}
                                    entry={entry}
                                    maxMarks={assessment.max_marks}
                                    onScoreChange={handleScoreChange}
                                    onRemarksChange={handleRemarksChange}
                                />
                            ))}
                        </Box>
                    )}
                </CardContent>
            </Card>
        </Box>
    );
}
