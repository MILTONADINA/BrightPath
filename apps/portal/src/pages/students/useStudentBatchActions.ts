/**
 * Batch actions for the Students page selection toolbar.
 *
 * Export: the full student list is already loaded on the page (useStudents
 * fetches all), so the selected rows are exported client-side via
 * useExport().exportToCSV — no dedicated bulk-export endpoint exists yet.
 *
 * Delete: there is no bulk-delete endpoint either, so we fan the selected ids
 * out over the single useDeleteStudent mutation (each call enforces the same
 * permission check + audit log). Guarded by a confirm; clears the selection.
 *
 * Roster batch outcome (feature 96, BP-BLUEPRINT-0472-001 FR-001/FR-002): when
 * the Students area shows a learner roster batch, `batchOutcome` is the ONLY
 * verdict it may display. It is `committed` solely when every item committed;
 * any other mix is `completed_with_failures`, and each learner's own outcome
 * is reported independently in `learnerOutcomes` (never inferred from the
 * aggregate).
 */
import { useMemo } from "react";
import { useExport } from "@/hooks/useExport";
import { useDeleteStudent } from "@/hooks/useStudents";
import {
  learnerBatchOutcomeOf,
  type LearnerBatchItem,
  type LearnerBatchOutcome,
  type LearnerBatchOutcomeSummary,
  type LearnerBatchSummary,
} from "@/lib/api/learner-batches";

// Mirrors the GET /students list projection (backend STUDENTS_LIST_SELECT):
// `current_status`, the class name nested under enrollment → class_sections →
// classes, and a primary-guardian phone. The list has NO student-level
// email/phone, so those are not declared here.
export interface BatchActionStudentRow {
  id: string;
  admission_number?: string;
  first_name?: string;
  last_name?: string;
  current_status?: string | null;
  student_enrollments?: Array<{
    class_sections?: {
      classes?: { name?: string | null } | null;
    } | null;
  }> | null;
  student_guardians?: Array<{
    guardians?: { phone_primary?: string | null } | null;
  }> | null;
}

/** Optional roster batch the Students area is reporting on (feature 96). */
export interface StudentLearnerBatchView {
  summary: LearnerBatchSummary | null;
  items?: LearnerBatchItem[];
}

export interface LearnerItemOutcome {
  itemIndex: number;
  learnerNumber: string;
  outcome: LearnerBatchOutcome;
  code: string | null;
}

/** Each learner keeps its own outcome; none is derived from the batch state. */
export function learnerOutcomesOf(items: LearnerBatchItem[] | undefined): LearnerItemOutcome[] {
  return (items ?? []).map((item) => ({
    itemIndex: item.item_index,
    learnerNumber: item.learner_number,
    outcome: item.outcome,
    code: item.error_code ?? item.validation_code ?? null,
  }));
}

export function useStudentBatchActions(
  students: BatchActionStudentRow[],
  selectedStudents: string[],
  onClearSelection: () => void,
  learnerBatch?: StudentLearnerBatchView | null,
) {
  const { exportToCSV } = useExport();
  const { mutate: deleteStudent } = useDeleteStudent();
  const batchSummary = learnerBatch?.summary ?? null;
  const batchItems = learnerBatch?.items;
  const batchOutcome: LearnerBatchOutcomeSummary = useMemo(
    () => learnerBatchOutcomeOf(batchSummary),
    [batchSummary],
  );
  const learnerOutcomes = useMemo(() => learnerOutcomesOf(batchItems), [batchItems]);

  const exportSelected = () => {
    const rows = students
      .filter((s) => selectedStudents.includes(s.id))
      .map((s) => ({
        admission_number: s.admission_number ?? "",
        first_name: s.first_name ?? "",
        last_name: s.last_name ?? "",
        // Phone comes from the primary guardian (list has no student-level
        // email/phone); class + status use the real list field names.
        phone: s.student_guardians?.[0]?.guardians?.phone_primary ?? "",
        class: s.student_enrollments?.[0]?.class_sections?.classes?.name ?? "",
        status: s.current_status ?? "active",
      }));
    void exportToCSV(rows, "students");
  };

  const deleteSelected = () => {
    if (
      !window.confirm(
        `Delete ${selectedStudents.length} selected student(s)? This cannot be undone.`,
      )
    ) {
      return;
    }
    selectedStudents.forEach((id) => deleteStudent(id));
    onClearSelection();
  };

  return { exportSelected, deleteSelected, batchOutcome, learnerOutcomes };
}
