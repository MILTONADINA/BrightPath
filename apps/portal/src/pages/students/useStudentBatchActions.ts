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
 */
import { useExport } from "@/hooks/useExport";
import { useDeleteStudent } from "@/hooks/useStudents";

export interface BatchActionStudentRow {
  id: string;
  admission_number?: string;
  first_name?: string;
  last_name?: string;
  email?: string | null;
  phone?: string | null;
  status?: string | null;
  student_enrollments?: Array<{
    classes?: { name?: string | null } | null;
  }> | null;
}

export function useStudentBatchActions(
  students: BatchActionStudentRow[],
  selectedStudents: string[],
  onClearSelection: () => void,
) {
  const { exportToCSV } = useExport();
  const { mutate: deleteStudent } = useDeleteStudent();

  const exportSelected = () => {
    const rows = students
      .filter((s) => selectedStudents.includes(s.id))
      .map((s) => ({
        admission_number: s.admission_number ?? "",
        first_name: s.first_name ?? "",
        last_name: s.last_name ?? "",
        email: s.email ?? "",
        phone: s.phone ?? "",
        class: s.student_enrollments?.[0]?.classes?.name ?? "",
        status: s.status ?? "active",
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

  return { exportSelected, deleteSelected };
}
