export const AUDIT_ACTION_CATEGORY_DEFINITIONS = [
  {
    value: 'students',
    label: 'Students',
    prefixes: [
      'student.',
      'student_',
      'students.',
      'enrollment.',
      'enrollments.',
      'guardian.',
    ],
  },
  {
    value: 'grades',
    label: 'Grades and exams',
    prefixes: [
      'grade.',
      'grade_',
      'grades.',
      'assessment.',
      'assessments.',
      'exam.',
    ],
  },
  {
    value: 'payments',
    label: 'Payments and invoices',
    prefixes: [
      'payment.',
      'payment_',
      'payments.',
      'invoice.',
      'invoices.',
      'refund.',
    ],
  },
  {
    value: 'attendance',
    label: 'Attendance',
    prefixes: ['attendance.', 'attendance_'],
  },
  {
    value: 'staff',
    label: 'Staff',
    prefixes: ['staff.', 'staff_', 'leave_request.', 'department.'],
  },
  {
    value: 'timetables',
    label: 'Timetables',
    prefixes: ['timetable.', 'timetable_', 'schedule.', 'exam_slot.'],
  },
] as const;

export type AuditActionCategory =
  (typeof AUDIT_ACTION_CATEGORY_DEFINITIONS)[number]['value'];

export const AUDIT_ACTION_CATEGORIES = AUDIT_ACTION_CATEGORY_DEFINITIONS.map(
  ({ value }) => value,
);

export const AUDIT_ACTION_CATEGORY_OPTIONS =
  AUDIT_ACTION_CATEGORY_DEFINITIONS.map(({ value, label }) => ({
    value,
    label,
  }));

export function actionPrefixesForCategory(category: AuditActionCategory) {
  return AUDIT_ACTION_CATEGORY_DEFINITIONS.find(
    (definition) => definition.value === category,
  )!.prefixes;
}
