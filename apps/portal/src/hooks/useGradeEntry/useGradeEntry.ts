import { useState, useEffect, useCallback } from "react";
import {
  useAssessment,
  useAssessmentGrades,
  useBulkUpsertGrades,
  calculateLetterGrade,
  useAssessmentStats,
  useUpdateAssessmentStatus,
} from "@/hooks/useGrades";
import { useClassEnrollments } from "@/hooks/useEnrollments";
import { useOfflineSync } from "@/hooks/useOfflineSync";
import { exportAssessmentGrades } from "@/lib/exportUtils";
import { trackEvent } from "@/lib/posthog";
import { toast } from "sonner";
import type { GradeData, StudentInfo } from "./helpers";
import { buildGradeEntryEvent, buildGradesToSave, computeGradeOnScoreChange } from "./helpers";

export function useGradeEntry(assessmentId: string | undefined) {
  const { data: assessment, isLoading: assessmentLoading } = useAssessment(
    assessmentId || ""
  );
  const { data: existingGrades, isLoading: gradesLoading } =
    useAssessmentGrades(assessmentId || "");
  const { data: enrollments, isLoading: enrollmentsLoading } =
    useClassEnrollments(assessment?.class_id || "");
  const { data: stats } = useAssessmentStats(assessmentId || "");
  const bulkUpsertMutation = useBulkUpsertGrades();
  const updateStatusMutation = useUpdateAssessmentStatus();
  const { isOnline, queueOperation, pendingCount } = useOfflineSync();

  const [grades, setGrades] = useState<Record<string, GradeData>>({});
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [autoSaveEnabled] = useState(true);

  // Initialize grades from existing data or enrollments
  useEffect(() => {
    if (!enrollments || !assessment || !assessmentId) return;

    const initialGrades: Record<string, GradeData> = {};

    enrollments.forEach((enrollment) => {
      const studentId = enrollment.student_id;
      const existingGrade = existingGrades?.find(
        (g) => g.student_id === studentId
      );

      if (existingGrade) {
        initialGrades[studentId] = {
          score: existingGrade.score,
          grade: existingGrade.grade || "",
          remarks: existingGrade.remarks || "",
        };
      } else {
        initialGrades[studentId] = { score: null, grade: "", remarks: "" };
      }
    });

    setGrades(initialGrades);
  }, [enrollments, existingGrades, assessment, assessmentId]);

  const handleScoreChange = (studentId: string, score: string) => {
    setGrades((prev) => ({
      ...prev,
      [studentId]: computeGradeOnScoreChange(
        studentId,
        score,
        assessment?.total_marks,
        prev[studentId]
      ),
    }));
  };

  const handleRemarksChange = (studentId: string, remarks: string) => {
    setGrades((prev) => ({
      ...prev,
      [studentId]: { ...prev[studentId], remarks },
    }));
  };

  const handleSaveDraft = useCallback(async () => {
    if (!assessmentId) return;

    const gradesToSave = buildGradesToSave(assessmentId, grades, assessment);
    if (gradesToSave.length === 0) return;

    if (!isOnline) {
      queueOperation({ type: "create", table: "grades", data: gradesToSave });
      toast.info("Grades saved offline", { description: "Will sync when back online" });
      return;
    }

    try {
      await bulkUpsertMutation.mutateAsync(gradesToSave);

      if (assessment?.workflow_status !== "draft") {
        await updateStatusMutation.mutateAsync({ id: assessmentId, status: "draft" });
      }
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      if (
        !navigator.onLine ||
        (error instanceof Error && error.message?.includes("fetch"))
      ) {
        queueOperation({ type: "create", table: "grades", data: gradesToSave });
        toast.info("Network error - saved offline");
      } else {
        toast.error(`Failed to save draft: ${errorMessage}`);
      }
    }
  }, [
    assessmentId,
    grades,
    isOnline,
    queueOperation,
    bulkUpsertMutation,
    assessment,
    updateStatusMutation,
  ]);

  // Auto-save draft periodically
  useEffect(() => {
    if (!autoSaveEnabled || !assessmentId) return;

    const autoSaveTimer = setInterval(() => {
      const hasGrades = Object.entries(grades).some(
        ([, gradeData]) => gradeData.score !== null
      );
      if (hasGrades) {
        handleSaveDraft();
      }
    }, 30000);

    return () => clearInterval(autoSaveTimer);
  }, [grades, autoSaveEnabled, assessmentId, handleSaveDraft]);

  const handleSaveGrades = async (submitForVerification = false) => {
    if (!assessmentId) return;

    const gradesToSave = buildGradesToSave(assessmentId, grades, assessment);

    if (gradesToSave.length === 0) {
      // Empty either because no scores were entered, or because the assessment
      // is missing the subject/class/term/max_marks the bulk-upsert DTO requires.
      const hasEnteredScores = Object.values(grades).some(
        (g) => g.score !== null && g.score !== undefined
      );
      if (hasEnteredScores) {
        toast.error(
          "Cannot save grades: this assessment is missing its subject, class, term or maximum marks."
        );
      } else {
        toast.error("Please enter at least one grade");
      }
      return;
    }

    const totalStudents = enrollments?.length || 0;
    if (gradesToSave.length < totalStudents && submitForVerification) {
      const confirmed = window.confirm(
        `You have entered grades for ${gradesToSave.length} out of ${totalStudents} students. Do you want to submit for verification anyway?`
      );
      if (!confirmed) return;
    }

    if (!isOnline) {
      queueOperation({ type: "create", table: "grades", data: gradesToSave });
      if (submitForVerification) {
        queueOperation({
          type: "update",
          table: "assessments",
          data: { id: assessmentId, workflow_status: "submitted" },
        });
      }
      toast.success("Grades saved offline", { description: "Will sync when back online" });
      return;
    }

    try {
      await bulkUpsertMutation.mutateAsync(gradesToSave);

      // SG-8 product funnel: grades were entered for an assessment.
      trackEvent("grade_entry", buildGradeEntryEvent(assessment?.subject_id, gradesToSave.length));

      if (submitForVerification) {
        await updateStatusMutation.mutateAsync({ id: assessmentId, status: "submitted" });
        toast.success("Grades submitted for verification", { description: "Awaiting HOD verification" });
      } else {
        toast.success("Grades saved successfully");
      }
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      if (
        !navigator.onLine ||
        (error instanceof Error && error.message?.includes("fetch"))
      ) {
        queueOperation({ type: "create", table: "grades", data: gradesToSave });
        toast.info("Network error - saved offline");
      } else {
        toast.error(`Failed to save grades: ${errorMessage}`);
      }
    }
  };

  const handleImportSuccess = (
    importedGrades: Array<{
      student_id: string;
      score: number;
      grade?: string;
      remarks?: string;
    }>
  ) => {
    const newGrades = { ...grades };

    importedGrades.forEach((grade) => {
      const letterGrade = calculateLetterGrade(grade.score, assessment?.total_marks || 100);
      newGrades[grade.student_id] = {
        score: grade.score,
        grade: letterGrade,
        remarks: grade.remarks || "",
      };
    });

    setGrades(newGrades);
  };

  const handleExport = () => {
    try {
      if (!existingGrades || existingGrades.length === 0) {
        toast.error("No grades to export");
        return;
      }
      exportAssessmentGrades(existingGrades, assessment, stats);
      toast.success("Grades exported successfully");
    } catch {
      toast.error("Failed to export grades");
    }
  };

  const students: StudentInfo[] =
    enrollments?.map((e) => ({
      id: e.student_id,
      name: e.students?.profiles?.full_name || "N/A",
      admissionNumber: e.students?.admission_number || "",
    })) || [];

  return {
    assessment,
    assessmentLoading,
    gradesLoading,
    enrollmentsLoading,
    enrollments,
    existingGrades,
    stats,
    grades,
    students,
    isOnline,
    pendingCount,
    importDialogOpen,
    setImportDialogOpen,
    bulkUpsertMutation,
    updateStatusMutation,
    handleScoreChange,
    handleRemarksChange,
    handleSaveDraft,
    handleSaveGrades,
    handleImportSuccess,
    handleExport,
  };
}
