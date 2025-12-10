export const USER_ROLES = [
  {
    value: "principal",
    label: "Principal",
    description: "Full access to school operations",
  },
  {
    value: "admin",
    label: "Administrator",
    description: "Manage users and settings",
  },
  {
    value: "school_admin",
    label: "School Admin",
    description: "Manage school operations",
  },
  {
    value: "hod",
    label: "Head of Department",
    description: "Manage department curriculum and staff",
  },
  {
    value: "teacher",
    label: "Teacher",
    description: "Manage classes, attendance, and grades",
  },
  {
    value: "finance",
    label: "Finance Officer",
    description: "Manage fees, invoices, and payments",
  },
  {
    value: "exam_officer",
    label: "Exam Officer",
    description: "Manage assessments and reports",
  },
  {
    value: "parent",
    label: "Parent",
    description: "View student progress and pay fees",
  },
  {
    value: "student",
    label: "Student",
    description: "View timetable and results",
  },
] as const;

export type UserRole = (typeof USER_ROLES)[number]["value"];
