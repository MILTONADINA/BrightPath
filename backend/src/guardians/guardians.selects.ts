import { Prisma } from '@prisma/client';

// R76 #7 (sensitive-data exposure): an un-clamped findMany/findFirst returned
// EVERY guardians column — including national_id / employer / work_phone — to
// any reader (GET /guardians is open to TEACHER). These explicit projections
// expose ONLY the fields the portal consumers actually read and deliberately
// EXCLUDE national_id, employer, work_phone (sensitive PII that is never
// rendered by any active consumer).

// Minimal student-link projection (the link table holds no sensitive PII).
export const STUDENT_GUARDIANS_SELECT = {
  select: {
    id: true,
    relationship: true,
    is_primary_contact: true,
    is_emergency_contact: true,
    students: {
      select: {
        id: true,
        admission_number: true,
        first_name: true,
        last_name: true,
      },
    },
  },
} satisfies Prisma.guardians$student_guardiansArgs;

// GUARDIAN_SAFE_SELECT — the minimal contact/identity set. Used by findOne /
// findByPhone / findByStudentId, where no UI consumer reads occupation either.
export const GUARDIAN_SAFE_SELECT = {
  id: true,
  tenant_id: true,
  user_id: true,
  title: true,
  first_name: true,
  last_name: true,
  phone_primary: true,
  phone_secondary: true,
  email: true,
  photo_url: true,
  preferred_language: true,
  preferred_contact_method: true,
  sms_opt_in: true,
  email_opt_in: true,
  created_at: true,
  updated_at: true,
} satisfies Prisma.guardiansSelect;

// GUARDIAN_LIST_SELECT — findAll feeds GuardiansManager, which renders
// `occupation` in a column, so the list view keeps it. Still excludes the truly
// sensitive national_id / employer / work_phone.
export const GUARDIAN_LIST_SELECT = {
  ...GUARDIAN_SAFE_SELECT,
  occupation: true,
} satisfies Prisma.guardiansSelect;

// findAll: list rows + their student links + minimal linked user.
export const GUARDIAN_LIST_WITH_LINKS_SELECT = {
  ...GUARDIAN_LIST_SELECT,
  student_guardians: STUDENT_GUARDIANS_SELECT,
  users: { select: { id: true, email: true } },
} satisfies Prisma.guardiansSelect;

// findOne: safe detail row + student links + linked user (with name).
export const GUARDIAN_DETAIL_SELECT = {
  ...GUARDIAN_SAFE_SELECT,
  student_guardians: STUDENT_GUARDIANS_SELECT,
  users: {
    select: { id: true, email: true, first_name: true, last_name: true },
  },
} satisfies Prisma.guardiansSelect;
