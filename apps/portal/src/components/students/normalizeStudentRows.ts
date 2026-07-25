/**
 * Reshapes raw GET /students rows into the flat shape every students-list
 * consumer (this table, the mobile card, the shared filterStudentRows
 * predicate) actually reads.
 *
 * Two mismatches with the backend list projection (`STUDENTS_LIST_SELECT`)
 * made the list lie:
 *  - the class is nested TWO levels deep
 *    (`student_enrollments[].class_sections.classes`), while the portal read
 *    one level (`student_enrollments[].classes`) — so the Class column showed
 *    "N/A" for every enrolled student and the Class filter matched no row;
 *  - the enrollment status column is `current_status`, not `status` — so every
 *    badge fell back to "Active" and the Status filter matched nothing.
 *
 * Normalising once here (instead of duplicating the two-level walk at each
 * read site) keeps the table, the card and the filter predicate in agreement.
 * The original `class_sections` node is preserved so a consumer reading the
 * true backend path keeps working.
 *
 * The projection deliberately OMITS the student's own email/phone (PII clamp —
 * they are served only on the detail path), so the contact column is sourced
 * from the primary guardian, which the projection DOES include.
 */

/** Class relation as projected on an enrollment row. */
export interface StudentClassRef {
  id?: string | null;
  name?: string | null;
}

export interface StudentEnrollmentRow {
  classes?: StudentClassRef | null;
  class_sections?: {
    id?: string | null;
    classes?: StudentClassRef | null;
  } | null;
}

/** The subset of a raw list row this normaliser reads. */
export interface RawStudentRow {
  status?: string | null;
  current_status?: string | null;
  student_enrollments?: StudentEnrollmentRow[] | null;
  student_guardians?: Array<{
    guardians?: {
      first_name?: string | null;
      last_name?: string | null;
      phone_primary?: string | null;
    } | null;
  }> | null;
}

/** Fields guaranteed to exist (and to be correct) after normalisation. */
export interface NormalizedStudentFields {
  status: string;
  student_enrollments: StudentEnrollmentRow[];
  guardianName: string | null;
  guardianPhone: string | null;
}

export function normalizeStudentRows<T extends RawStudentRow>(
  rows: T[],
): Array<T & NormalizedStudentFields> {
  return rows.map((row) => {
    const enrollments = (row.student_enrollments ?? []).map((enrolment) => ({
      ...enrolment,
      // Lift the two-level class onto the enrollment; keep the legacy one-level
      // shape as a fallback so already-flattened rows still resolve.
      classes: enrolment.class_sections?.classes ?? enrolment.classes ?? null,
    }));
    const guardian = row.student_guardians?.[0]?.guardians ?? null;
    const guardianName = [guardian?.first_name, guardian?.last_name]
      .filter(Boolean)
      .join(" ");

    return {
      ...row,
      status: row.status ?? row.current_status ?? "active",
      student_enrollments: enrollments,
      guardianName: guardianName || null,
      guardianPhone: guardian?.phone_primary ?? null,
    };
  });
}
