import { Prisma } from '@prisma/client';

/**
 * INV-CONTRACT-008 — projection of `student_medical_records` restricted to the
 * columns that exist in the APPLIED production schema.
 *
 * `schema.prisma` declares `encryption_version Int @default(0) @db.SmallInt` on
 * this model, but the column exists only in the still-unapplied migration
 * `supabase/migrations/20260817032000_w011_medical_encryption_envelopes.sql`.
 * The applied contract —
 * `backend/prisma/migrations/0_baseline/migration.sql:6088-6106` plus
 * `backend/prisma/applied-ddl.sql` — has 16 columns and no `encryption_version`.
 *
 * An UNPROJECTED `findMany`/`findFirst` makes Prisma name every declared field
 * in the SELECT list, so production answers `42703 undefined column` and Prisma
 * raises `P2022` — the read fails outright rather than degrading. Any shipped
 * read of this table must therefore project explicitly through this constant
 * until the envelope migration is applied; when it is, add
 * `encryption_version` here in the same change.
 *
 * The crypto helpers do NOT need `encryption_version` to read a row:
 * `decryptMedicalRecord` dispatches on the stored value's own envelope prefix
 * (`bpenc:v1:` / `bpplain:v0:` / `bplegacy:v0:`), not on the column.
 */
export const STUDENT_MEDICAL_RECORD_APPLIED_SELECT = {
  id: true,
  tenant_id: true,
  student_id: true,
  blood_group: true,
  genotype: true,
  known_allergies: true,
  current_medications: true,
  medical_conditions: true,
  disabilities: true,
  immunization_status: true,
  insurance_provider: true,
  insurance_policy_number: true,
  emergency_medical_contact: true,
  special_dietary_requirements: true,
  created_at: true,
  updated_at: true,
} as const satisfies Prisma.student_medical_recordsSelect;
