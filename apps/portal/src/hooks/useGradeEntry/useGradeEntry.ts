import { useState, useEffect, useCallback } from "react";
import {
  useAssessment,
  useAssessmentGrades,
  useBulkUpsertGrades,
  useAssessmentStats,
  useUpdateAssessmentStatus,
} from "@/hooks/useGrades";
import { useClassEnrollments } from "@/hooks/useEnrollments";
import { useNetworkStatus } from "@/hooks/useOffline";
import { trackEvent } from "@/lib/posthog";
import { toast } from "sonner";
import type { GradeScaleItem } from "@/lib/api/grades";
import { isStaleGradeBaseVersion } from "@/lib/api/grades/grade-base-version";
import { letterFromScale } from "@/lib/grades/letter-from-scale";
import type { GradeData, StudentInfo } from "./helpers";
import { useAssessmentGradeExport } from "@/hooks/useGradeExportActions";
import {
  buildGradeEntryEvent,
  buildGradesToSave,
  computeGradeOnScoreChange,
  resolveMaxMarks,
  toGradeData,
} from "./helpers";

const GRADES_NOT_SAVED_OFFLINE =
  "Grades not saved: you are offline. Reconnect and save again.";
const GRADES_NOT_SAVED_CONNECTION_LOST =
  "Grades not saved: the connection was lost. Reconnect and save again.";

/**
 * @param gradeBands the SCHOOL'S grade scale (GET /grading/scale/effective),
 * supplied by the page. Every letter this hook produces — the preview beside a
 * typed mark and the letter attached to an imported row — is read off these
 * bands, because buildGradesToSave PERSISTS `letter_grade` and the backend
 * treats a caller-supplied letter as authoritative. Undefined (no scale
 * configured, or the read failed) means NO letter is produced and the server
 * stamps one from the tenant's own ranges (INV-CONTRACT-006).
 */
export function useGradeEntry(
  assessmentId: string | undefined,
  gradeBands?: GradeScaleItem[] | null
) {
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
  const { isOnline } = useNetworkStatus();
  const { handleExport, isExporting } = useAssessmentGradeExport(
    existingGrades,
    assessment,
    stats
  );

  const [grades, setGrades] = useState<Record<string, GradeData>>({});
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [autoSaveEnabled] = useState(true);

  // Initialize grades from existing data or enrollments
  useEffect(() => {
    if (!enrollments || !assessment || !assessmentId) return;

    const initialGrades: Record<string, GradeData> = {};

    enrollments.forEach((enrollment) => {
      const studentId = enrollment.student_id;
      // The backend row carries marks_obtained/letter_grade (schema.prisma
      // model grades) — there is no score/grade column, so reading those left
      // every previously-saved mark blank. See helpers.toGradeData.
      initialGrades[studentId] = toGradeData(
        existingGrades?.find((g) => g.student_id === studentId)
      );
    });

    setGrades(initialGrades);
  }, [enrollments, existingGrades, assessment, assessmentId]);

  const handleScoreChange = (studentId: string, score: string) => {
    setGrades((prev) => ({
      ...prev,
      [studentId]: computeGradeOnScoreChange(
        studentId,
        score,
        resolveMaxMarks(assessment),
        prev[studentId],
        gradeBands
      ),
    }));
  };

  const handleRemarksChange = (studentId: string, remarks: string) => {
    setGrades((prev) => ({
      ...prev,
      [studentId]: { ...prev[studentId], remarks },
    }));
  };

  // R78 (HIGH): `revertToDraft` is OPT-IN. The 30s autosave used to run the same
  // path unconditionally, so an assessment the teacher had already SUBMITTED (or
  // an HOD had VERIFIED) was silently pushed back to `draft` every half minute —
  // yanking it out of the HOD's verification queue with no user action and no
  // notice. Autosave now persists marks only; a status change is a deliberate,
  // user-initiated act, and even then never undoes an approval (verified/
  // released) — only a not-yet-reviewed `submitted` may be recalled to draft.
  const handleSaveDraft = useCallback(async (revertToDraft = false) => {
    if (!assessmentId) return;

    const gradesToSave = buildGradesToSave(assessmentId, grades, assessment);
    if (gradesToSave.length === 0) return;

    if (!isOnline) {
      // LB-18: online-only. Nothing is queued; the user is told the save did not happen.
      toast.error(GRADES_NOT_SAVED_OFFLINE);
      return;
    }

    try {
      await bulkUpsertMutation.mutateAsync(gradesToSave);

      if (revertToDraft && assessment?.status === "submitted") {
        await updateStatusMutation.mutateAsync({ id: assessmentId, status: "draft" });
        toast.info("Assessment recalled to draft", {
          description: "It has been removed from the verification queue.",
        });
      }
    } catch (error: unknown) {
      // Stale base version: the hook has refetched the grades and told the user.
      if (isStaleGradeBaseVersion(error)) return;
      const errorMessage = error instanceof Error ? error.message : String(error);
      if (
        !navigator.onLine ||
        (error instanceof Error && error.message?.includes("fetch"))
      ) {
        toast.error(GRADES_NOT_SAVED_CONNECTION_LOST);
      } else {
        toast.error(`Failed to save draft: ${errorMessage}`);
      }
    }
  }, [
    assessmentId,
    grades,
    isOnline,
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
        handleSaveDraft().catch((error: unknown) => {
          toast.error(`Auto-save failed: ${error instanceof Error ? error.message : String(error)}`);
        });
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
      // LB-18: online-only. Nothing is queued; the user is told the save did not happen.
      toast.error(GRADES_NOT_SAVED_OFFLINE);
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
      // Stale base version: the hook has refetched the grades and told the user.
      if (isStaleGradeBaseVersion(error)) return;
      const errorMessage = error instanceof Error ? error.message : String(error);
      if (
        !navigator.onLine ||
        (error instanceof Error && error.message?.includes("fetch"))
      ) {
        toast.error(GRADES_NOT_SAVED_CONNECTION_LOST);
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
      const maxMarks = resolveMaxMarks(assessment) ?? 100;
      const percentage = maxMarks > 0 ? (grade.score / maxMarks) * 100 : 0;
      newGrades[grade.student_id] = {
        score: grade.score,
        // `calculateLetterGrade` was imported from @/hooks/useGrades, which
        // exports no such symbol — importing a CSV threw "not a function".
        // The school's own band, or none.
        grade: letterFromScale(percentage, gradeBands) ?? "",
        remarks: grade.remarks || "",
      };
    });

    setGrades(newGrades);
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
    isExporting,
  };
}
