import { Prisma } from '@prisma/client';
import { PROFILE_APPLIED_SELECT } from '../common/applied-schema-selects';

/** Secret-stripped public_users projection. The SELECT, not role access, keeps
 * credential and settings fields out of staff responses. */
export const STAFF_USER_SAFE_SELECT = {
  id: true,
  tenant_id: true,
  email: true,
  phone: true,
  first_name: true,
  last_name: true,
  preferred_name: true,
  avatar_url: true,
  status: true,
  email_verified_at: true,
  phone_verified_at: true,
  last_login_at: true,
  two_factor_enabled: true,
  preferred_language: true,
  timezone: true,
  created_at: true,
  updated_at: true,
} satisfies Prisma.public_usersSelect;

/**
 * The identity join every staff read returns.
 *
 * INV-CONTRACT-008: `profiles` is projected through an explicit applied-schema
 * SELECT, never `profiles: true`. The desired model declares `school_id`, a
 * column production does not have, so the bare include made GET /staff and
 * GET /staff/:id raise P2022 (`42703 undefined column profiles.school_id`) —
 * the whole staff directory, unreadable in production.
 */
export const STAFF_RECORD_INCLUDE = {
  users: { select: STAFF_USER_SAFE_SELECT },
  profiles: { select: PROFILE_APPLIED_SELECT },
} satisfies Prisma.staffInclude;
