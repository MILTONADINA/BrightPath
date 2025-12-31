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

    // Fetch Assessment Details
    const { data: assessment, isLoading: assessmentLoading, error: assessmentError } = useQuery({
        queryKey: ["assessment-detail", assessmentId],
        queryFn: async () => {
            if (!assessmentId) return null;
            const { data, error } = await supabase
                .from("assessments")
                .select(`
          id, 
          name, 
          type,
          max_marks, 
          due_date,
          is_published,
          terms(id, name, is_current)
        `)
                .eq("id", assessmentId)
                .single();

            if (error) throw error;
            return data;
        },
        enabled: !!assessmentId,
    });

    // Fetch class and subject details
    const { data: classSubjectInfo } = useQuery({
        queryKey: ["class-subject-info", classId, subjectId],
        queryFn: async () => {
            if (!classId || !subjectId) return null;
            // Use backend API for class and subject data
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

    // Fetch Students in class + Existing Grades
    const { data: rosterData, isLoading: rosterLoading, error: rosterError } = useQuery({
        queryKey: ["grade-roster", assessmentId, classId, subjectId, profile?.tenant_id],
        queryFn: async () => {
            if (!profile?.tenant_id || !assessmentId || !classId || !subjectId) return null;

            // Get current term
            const { data: currentTerm } = await supabase
                .from("terms")
                .select("id")
                .eq("tenant_id", profile.tenant_id)
                .eq("is_current", true)
                .maybeSingle();

            // Get Students enrolled in this class
            const { data: enrollments, error: studentsError } = await supabase
                .from("student_enrollments")
                .select(`
          student_id,
          students(
            id, 
            admission_number,
            first_name,
            last_name
          )
        `)
                .eq("class_section_id", classId)
                .eq("tenant_id", profile.tenant_id)
                .eq("status", "active");

            if (studentsError) throw studentsError;

            // Get Existing Grades for this assessment + class + subject
            const { data: existingGrades, error: gradesError } = await supabase
                .from("grades")
                .select("id, student_id, marks_obtained, remarks")
                .eq("assessment_id", assessmentId)
                .eq("class_section_id", classId)
                .eq("subject_id", subjectId)
                .eq("tenant_id", profile.tenant_id);

            if (gradesError) throw gradesError;

            // Create grade lookup
            const gradeMap = new Map(existingGrades?.map(g => [g.student_id, g]) || []);

            // Map students with their grades
            const students = (enrollments || []).map(enrollment => {
                const student = enrollment.students;
                const existing = gradeMap.get(enrollment.student_id);

                return {
                    id: enrollment.student_id,
                    name: student ? `${student.first_name || ""} ${student.last_name || ""}`.trim() : "Unknown",
                    admNo: student?.admission_number || "N/A",
                    existingGrade: existing || null,
                };
            });

            return {
                students,
                termId: currentTerm?.id || "",
                gradeCount: existingGrades?.length || 0,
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

    // Save Mutation
    const saveMutation = useMutation({
        mutationFn: async () => {
            if (!profile?.tenant_id || !rosterData?.termId || !assessmentId || !classId || !subjectId) {
                throw new Error("Missing required data");
            }

            const modifiedGrades = Object.values(grades).filter(g => g.is_modified && g.marks_obtained !== "");

            if (modifiedGrades.length === 0) return;

            const now = new Date().toISOString();

            // Prepare upsert data
            const upsertData = modifiedGrades.map(g => ({
                // If existing grade, include ID for update
                ...(g.existing_grade_id ? { id: g.existing_grade_id } : {}),
                assessment_id: assessmentId,
                student_id: g.student_id,
                class_id: classId,
                subject_id: subjectId,
                term_id: rosterData.termId,
                tenant_id: profile.tenant_id,
                marks_obtained: Number(g.marks_obtained),
                max_marks: assessment?.max_marks || 100,
                remarks: g.remarks || null,
                entered_by: profile.id,
                entered_at: now,
            }));

            const { error } = await supabase
                .from("grades")
                .upsert(upsertData, {
                    onConflict: "assessment_id,student_id,class_id,subject_id",
                    ignoreDuplicates: false
                });

            if (error) throw error;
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
            <div className="space-y-6">
                <Alert variant="destructive">
                    <ErrorIcon className="h-4 w-4" />
                    <AlertDescription>
                        Missing required parameters. Please go back and select class and subject.
                    </AlertDescription>
                </Alert>
                <Button onClick={() => navigate("/teacher/grade-entry")}>
                    <ArrowBackIcon className="mr-2 h-4 w-4" /> Back to Grade Entry
                </Button>
            </div>
        );
    }

    const isLoading = assessmentLoading || rosterLoading;

    if (isLoading) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <LoadingSpinner />
            </div>
        );
    }

    if (assessmentError || rosterError) {
        return (
            <div className="space-y-6 p-6">
                <Alert variant="destructive">
                    <ErrorIcon className="h-4 w-4" />
                    <AlertDescription>
                        {(assessmentError as Error)?.message || (rosterError as Error)?.message || "Error loading data"}
                    </AlertDescription>
                </Alert>
                <Button onClick={() => navigate("/teacher/grade-entry")}>
                    <ArrowBackIcon className="mr-2 h-4 w-4" /> Back to Grade Entry
                </Button>
            </div>
        );
    }

    if (!assessment) {
        return (
            <div className="space-y-6 p-6">
                <Alert>
                    <ErrorIcon className="h-4 w-4" />
                    <AlertDescription>Assessment not found</AlertDescription>
                </Alert>
                <Button onClick={() => navigate("/teacher/grade-entry")}>
                    <ArrowBackIcon className="mr-2 h-4 w-4" /> Back to Grade Entry
                </Button>
            </div>
        );
    }

    const modifiedCount = Object.values(grades).filter(g => g.is_modified).length;
    const enteredCount = Object.values(grades).filter(g => g.marks_obtained !== "").length;
    const totalStudents = rosterData?.students.length || 0;

    return (
        <div className="space-y-6 pb-20">
            {/* Header */}
            <div className="flex items-center gap-4">
                <Button variant="ghost" size="icon" onClick={() => navigate("/teacher/grade-entry")}>
                    <ArrowBackIcon className="h-5 w-5" />
                </Button>
                <div className="flex-1">
                    <PageHeader
                        title={`Grade Entry: ${assessment.name}`}
                        description={`${classSubjectInfo?.subjectCode || ""} ${classSubjectInfo?.subjectName || "Subject"} • ${classSubjectInfo?.className || "Class"} • Max: ${assessment.max_marks} marks`}
                    />
                </div>
                <Button
                    onClick={() => saveMutation.mutate()}
                    disabled={modifiedCount === 0 || saveMutation.isPending}
                    className="gap-2"
                >
                    <SaveIcon className="h-4 w-4" />
                    {saveMutation.isPending ? "Saving..." : `Save ${modifiedCount > 0 ? `(${modifiedCount})` : ""}`}
                </Button>
            </div>

            {/* Progress Card */}
            <Card>
                <CardContent className="py-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <div className="flex items-center gap-2">
                                <PeopleIcon className="h-4 w-4 text-muted-foreground" />
                                <span className="text-sm">{totalStudents} students</span>
                            </div>
                            <Badge variant={enteredCount === totalStudents ? "default" : "secondary"}>
                                {enteredCount === totalStudents ? (
                                    <><CheckCircleIcon className="h-3 w-3 mr-1" /> Complete</>
                                ) : (
                                    <>{enteredCount}/{totalStudents} entered</>
                                )}
                            </Badge>
                        </div>
                        <Badge variant="outline">{assessment.type}</Badge>
                    </div>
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
                        <p className="text-muted-foreground py-8 text-center">
                            No students enrolled in this class.
                        </p>
                    ) : (
                        <div className="space-y-4">
                            {Object.values(grades).map((entry) => (
                                <div
                                    key={entry.student_id}
                                    className="grid grid-cols-1 md:grid-cols-12 gap-4 p-4 border rounded-lg items-center"
                                >
                                    <div className="md:col-span-4">
                                        <p className="font-medium">{entry.student_name}</p>
                                        <p className="text-xs text-muted-foreground">ADM: {entry.admission_number}</p>
                                    </div>

                                    <div className="md:col-span-3">
                                        <label className="text-xs text-muted-foreground mb-1 block">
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
                                            <p className="text-xs text-red-500 mt-1">Exceeds max marks</p>
                                        )}
                                    </div>

                                    <div className="md:col-span-5">
                                        <label className="text-xs text-muted-foreground mb-1 block">
                                            Remarks (Optional)
                                        </label>
                                        <Input
                                            placeholder="Good work..."
                                            value={entry.remarks}
                                            onChange={(e) => handleRemarksChange(entry.student_id, e.target.value)}
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
