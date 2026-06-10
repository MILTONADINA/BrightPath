/**
 * Client-side student search for the Students page.
 *
 * Why client-side: GET /api/v1/students currently rejects its documented
 * filter params (`search`, `status`, `class_id`) with 400 VALIDATION.FAILED —
 * the global ValidationPipe whitelists the query against PaginationQueryDto,
 * which doesn't declare them (verified live 2026-06-10). Until the backend
 * DTO accepts them, the page filters the fetched list locally so the search
 * box works instead of erroring. Matches the box's promise: name, ID
 * (admission number), or guardian (name/phone).
 *
 * Extracted from Students.tsx to keep that file under the 300-line limit.
 */

interface SearchableStudent {
  first_name: string;
  last_name: string;
  admission_number?: string | null;
  student_guardians?: Array<{
    guardians?: {
      first_name?: string | null;
      last_name?: string | null;
      phone_primary?: string | null;
    } | null;
  }> | null;
}

export function filterStudentsBySearch<T extends SearchableStudent>(
  students: T[],
  query: string
): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return students;

  return students.filter((student) => {
    const guardian = student.student_guardians?.[0]?.guardians;
    const haystacks = [
      `${student.first_name} ${student.last_name}`,
      student.admission_number ?? "",
      guardian ? `${guardian.first_name ?? ""} ${guardian.last_name ?? ""}` : "",
      guardian?.phone_primary ?? "",
    ];
    return haystacks.some((value) => value.toLowerCase().includes(q));
  });
}
