import { Prisma } from '@prisma/client';

/**
 * INV-CONTRACT-008 — relation projections restricted to the APPLIED schema.
 *
 * `schema.prisma` is the DESIRED schema; production is
 * `backend/prisma/migrations/0_baseline/migration.sql` +
 * `backend/prisma/applied-ddl.sql`. A bare `include: { <relation>: true }`
 * projects EVERY scalar the desired model declares, so a column that exists
 * only in an unapplied migration turns the read into `42703 undefined column`
 * → Prisma `P2022` at runtime, however correct the query looks in review.
 *
 * Gate [43] (`scripts/check-applied-schema-deps.mjs`) cannot see this: it
 * resolves column references only against the delegate named in the query, so
 * the scalars an INCLUDED relation drags in are invisible to it. These
 * constants are the mechanical defence — an explicit `select` naming exactly
 * the columns production has.
 *
 * When a pending migration is applied, add its column here in the SAME commit
 * that removes it from the pending queue; never let a desired-only column in.
 */

/**
 * `profiles` minus `school_id`.
 *
 * `school_id` is declared on the desired model (the legacy half of the
 * expand-contract to `organization_id`) but production never received it, so
 * `profiles: true` breaks every read that includes a profile.
 */
export const PROFILE_APPLIED_SELECT = {
  id: true,
  tenant_id: true,
  organization_id: true,
  full_name: true,
  email: true,
  phone: true,
  gender: true,
  avatar_url: true,
  status: true,
  onboarding_complete: true,
  archived_at: true,
  created_at: true,
  updated_at: true,
  consents: true,
  email_verified: true,
  must_change_password: true,
} satisfies Prisma.profilesSelect;

/**
 * `subjects` minus `department_id`.
 *
 * `department_id` arrives with `supabase/migrations/20260817021000_w008_hod_
 * authority_and_scoping.sql`, which is still queued; the applied `subjects`
 * table has exactly the nine columns below.
 */
export const SUBJECT_APPLIED_SELECT = {
  id: true,
  tenant_id: true,
  name: true,
  code: true,
  description: true,
  category: true,
  is_active: true,
  created_at: true,
  updated_at: true,
} satisfies Prisma.subjectsSelect;
