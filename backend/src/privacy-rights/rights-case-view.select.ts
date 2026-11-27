import { Prisma } from '@prisma/client';

/**
 * Feature 83: the columns a case handler may see. subject_digest, dedupe_key
 * and intent_id never leave the backend (they would let a caller test
 * whether a claimed identifier has a case).
 */
export const RIGHTS_CASE_VIEW_SELECT = {
  id: true,
  organization_id: true,
  case_type: true,
  status: true,
  intake_channel: true,
  requester_authority: true,
  subject_ref: true,
  intake_reason: true,
  jurisdiction_policy_version: true,
  intake_at: true,
  identity_verified_at: true,
  clock_origin_at: true,
  deadline_at: true,
  decision: true,
  decision_reason: true,
  appeal_reason: true,
  version: true,
  created_at: true,
  updated_at: true,
  closed_at: true,
} satisfies Prisma.rights_casesSelect;

/** The case row a handler receives (RIGHTS_CASE_VIEW_SELECT). */
export type RightsCaseView = Prisma.rights_casesGetPayload<{
  select: typeof RIGHTS_CASE_VIEW_SELECT;
}>;
