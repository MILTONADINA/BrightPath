export const MARKED_ATTENDANCE_STATUSES = [
  "present",
  "absent",
  "late",
  "excused",
] as const;

export type MarkedAttendanceStatus =
  (typeof MARKED_ATTENDANCE_STATUSES)[number];
export type AttendanceDraftStatus = MarkedAttendanceStatus | "unmarked";
export type AttendanceDraftEntry = {
  status: AttendanceDraftStatus;
  remarks: string;
};
export type AttendanceDraft = Record<string, AttendanceDraftEntry>;

type ExistingEntry = {
  student_id: string;
  status: string;
  notes?: string | null;
};

export function isMarkedAttendanceStatus(
  value: string,
): value is MarkedAttendanceStatus {
  return (MARKED_ATTENDANCE_STATUSES as readonly string[]).includes(value);
}

export function hydrateAttendanceDraft(
  studentIds: readonly string[],
  existingEntries: readonly ExistingEntry[],
): AttendanceDraft {
  const existingByStudent = new Map(
    existingEntries.map((entry) => [entry.student_id, entry]),
  );
  return Object.fromEntries(
    studentIds.map((studentId) => {
      const existing = existingByStudent.get(studentId);
      return [
        studentId,
        {
          status:
            existing && isMarkedAttendanceStatus(existing.status)
              ? existing.status
              : "unmarked",
          remarks: existing?.notes ?? "",
        },
      ];
    }),
  );
}

export function isAttendanceDraftComplete(
  attendance: AttendanceDraft,
  studentIds: readonly string[],
): boolean {
  if (studentIds.length === 0) return false;
  const expected = new Set(studentIds);
  const actual = Object.keys(attendance);
  return (
    actual.length === expected.size &&
    actual.every((studentId) => expected.has(studentId)) &&
    studentIds.every((studentId) =>
      isMarkedAttendanceStatus(attendance[studentId]?.status ?? "unmarked"),
    )
  );
}

export function requireCompleteAttendanceEntries(
  attendance: AttendanceDraft,
  studentIds: readonly string[],
): Array<{
  student_id: string;
  status: MarkedAttendanceStatus;
  remarks: string;
}> {
  if (!isAttendanceDraftComplete(attendance, studentIds)) {
    throw new Error("Mark every student before saving attendance");
  }
  return studentIds.map((studentId) => {
    const entry = attendance[studentId];
    if (!entry || !isMarkedAttendanceStatus(entry.status)) {
      throw new Error("Mark every student before saving attendance");
    }
    return {
      student_id: studentId,
      status: entry.status,
      remarks: entry.remarks,
    };
  });
}
