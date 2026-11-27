import { Prisma } from '@prisma/client';
import {
  STAFF_DIRECTORY_PROFILE_SELECT,
  STAFF_DIRECTORY_USER_SELECT,
} from './staff-directory-select';

/** Secret-stripped public_users projection. The SELECT, not role access, keeps
 * credential and settings fields out of staff responses.
 *
 * Feature 17 FR-017: personal phone and its verification state are outside
 * the FIRST_SCHOOL_PORTAL_V1 section 5 staff-account class, so this is the
 * same section-5-safe projection the directory uses. */
export const STAFF_USER_SAFE_SELECT =
  STAFF_DIRECTORY_USER_SELECT satisfies Prisma.public_usersSelect;

/**
 * The identity join kept for legacy `include` callers.
 *
 * INV-CONTRACT-008: `profiles` is projected through an explicit applied-schema
 * SELECT, never `profiles: true` (the desired model's `school_id` is not in
 * production). FR-017: the projection is also section-5-safe (no profile
 * phone or gender).
 *
 * NOTE: `include` still returns every `staff` scalar. Live `/staff` reads use
 * STAFF_DIRECTORY_SELECT (staff-directory-select.ts) instead; do not add a new
 * `include: STAFF_RECORD_INCLUDE` read path.
 */
export const STAFF_RECORD_INCLUDE = {
  users: { select: STAFF_USER_SAFE_SELECT },
  profiles: { select: STAFF_DIRECTORY_PROFILE_SELECT },
} satisfies Prisma.staffInclude;
