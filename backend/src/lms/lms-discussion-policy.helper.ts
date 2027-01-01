import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { sameLmsId } from './lms-canonical-id';
import type {
  LmsContributionRef,
  LmsDiscussionContributionPort,
  LmsTx,
} from './lms-discussion-contribution.port';
import {
  type LmsDiscussionActor,
  lmsAudienceDenied,
  lmsNotFound,
} from './lms-discussion-unlocking.helper';

/**
 * The school's signed discussion policy (LB-07 Option A: the school's own
 * written policy encoded as versioned configuration it signs off). BrightPath
 * invents no value: when no signed version exists, or the needed value is
 * absent, the dependent operation is refused, never defaulted.
 */
export interface LmsDiscussionPolicy {
  version: number;
  appealWindowDays: number | null;
  quarantineHidesDescendants: boolean | null;
}

export async function currentLmsDiscussionPolicy(
  tx: LmsTx,
  tenantId: string,
  organizationId: string,
): Promise<LmsDiscussionPolicy | null> {
  const row = await tx.lms_discussion_policy_versions.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      signed_at: { not: null },
    },
    orderBy: { version: 'desc' },
    select: {
      version: true,
      appeal_window_days: true,
      quarantine_hides_descendants: true,
    },
  });
  return row
    ? {
        version: row.version,
        appealWindowDays: row.appeal_window_days,
        quarantineHidesDescendants: row.quarantine_hides_descendants,
      }
    : null;
}

/**
 * Resolve a contribution in the caller's capability schools (404 otherwise,
 * so another tenant, school or unknown id is indistinguishable) and require
 * the caller to be in its current server-derived audience.
 */
export async function lmsContributionForAudience(
  port: LmsDiscussionContributionPort,
  tx: LmsTx,
  actor: LmsDiscussionActor,
  contributionId: string,
): Promise<LmsContributionRef> {
  const c = await port.findContribution(
    tx,
    actor.tenantId,
    actor.organizationIds,
    contributionId,
  );
  if (!c) lmsNotFound();
  const member = await port.isCurrentAudience(
    tx,
    actor.tenantId,
    c.organizationId,
    c.classId,
    actor.actorId,
  );
  if (!member) lmsAudienceDenied();
  return c;
}

/** The author of a contribution may not decide moderation on it. */
export function assertLmsSeparateModerator(
  actorId: string,
  authorId: string,
): void {
  if (sameLmsId(actorId, authorId)) {
    throw new DomainException(
      ErrorCode.LMS_MODERATION_SEPARATION_OF_DUTIES,
      'A different moderator must decide this action.',
    );
  }
}
