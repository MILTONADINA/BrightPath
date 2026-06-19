/**
 * Shared client-side filter for the students list.
 *
 * `useStudents()` fetches the full tenant-scoped list (no server-side
 * search/filter params yet — see queries/useStudentServices), so the table,
 * card list and the Students-page batch actions all narrow the same loaded
 * array here. Keeping the predicate in one place lets the page-level Class /
 * Status Selects and the table's search box compose without drift.
 *
 * The row's class id is read from the eager-loaded enrollment relation
 * (`student_enrollments[0].classes.id`); status falls back to "active" to match
 * the badge default in StudentsTable.
 */
export interface FilterableStudentRow {
  first_name?: string;
  last_name?: string;
  admission_number?: string;
  status?: string | null;
  student_enrollments?: Array<{
    classes?: { id?: string | null; name?: string | null } | null;
  }> | null;
}

export interface StudentRowFilters {
  searchQuery?: string;
  classFilter?: string;
  statusFilter?: string;
}

export function filterStudentRows<T extends FilterableStudentRow>(
  students: T[],
  { searchQuery = "", classFilter = "all", statusFilter = "all" }: StudentRowFilters
): T[] {
  const query = searchQuery.trim().toLowerCase();
  return students.filter((student) => {
    if (query) {
      const fullName = `${student.first_name ?? ""} ${student.last_name ?? ""}`.toLowerCase();
      const matchesSearch =
        fullName.includes(query) ||
        (student.admission_number?.toLowerCase().includes(query) ?? false);
      if (!matchesSearch) return false;
    }

    if (classFilter && classFilter !== "all") {
      const classId = student.student_enrollments?.[0]?.classes?.id;
      if (classId !== classFilter) return false;
    }

    if (statusFilter && statusFilter !== "all") {
      if ((student.status ?? "active") !== statusFilter) return false;
    }

    return true;
  });
}
