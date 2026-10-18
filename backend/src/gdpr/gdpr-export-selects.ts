import { Prisma } from '@prisma/client';

/**
 * INV-CONTRACT-008 — the subject's own profile fields, projected to columns the
 * APPLIED schema actually has.
 *
 * The desired `profiles` model still declares `school_id` (the legacy half of
 * the `school_id → organization_id` expand-contract), but
 * `backend/prisma/applied-ddl.sql` drops it —
 * `ALTER TABLE public.profiles DROP COLUMN IF EXISTS school_id`. An
 * unprojected read therefore names a column production does not have and
 * raises `P2022`, taking the whole statutory export down with it.
 *
 * These are exactly the fields `requestDataExport` emits, so the projection is
 * also a PII floor: nothing beyond the seven the subject receives is read.
 */
export const GDPR_PROFILE_EXPORT_SELECT = {
  id: true,
  full_name: true,
  email: true,
  phone: true,
  gender: true,
  status: true,
  created_at: true,
} as const satisfies Prisma.profilesSelect;
