import { ConflictException, ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { effectDigest } from '../clinical-effects/clinical-effect.contract';
import type {
  ReferralAuthorityPort,
  ReferralDispatchPort,
  ReferralProjection,
} from './clinical-referral.ports';

/** The persisted referral fields the service reads back. */
export type ReferralRow = {
  id: string;
  tenant_id: string;
  organization_id: string;
  learner_id: string;
  issuer_actor_id: string;
  intent_id: string;
  version_no: number;
  recipient_ref: string;
  purpose_code: string;
  minimum_summary: string;
  dispatch_state: string;
  follow_up_state: string;
  effect_digest: string;
};

export type ReferralContent = {
  recipient_ref: string;
  purpose_code: string;
  minimum_summary: string;
};

/**
 * Effect digest for one referral operation (FR-011). Binds the operation, actor,
 * school, intent, learner and content; `extra` carries operation-specific bindings
 * such as the referral id and base version for an update.
 */
export function referralDigest(
  operation: string,
  binding: {
    tenantId: string;
    organizationId: string;
    actorId: string;
    intentId: string;
  },
  learnerId: string,
  content: ReferralContent,
  extra: Record<string, string | number> = {},
): string {
  return effectDigest(operation, binding, {
    learner_id: learnerId,
    recipient_ref: content.recipient_ref,
    purpose_code: content.purpose_code,
    minimum_summary: content.minimum_summary,
    ...extra,
  });
}

/** Effect digest for issuing a referral (FR-011). */
export function issueReferralDigest(
  tenantId: string,
  organizationId: string,
  actorId: string,
  learnerId: string,
  dto: ReferralContent & { intent_id: string },
): string {
  return referralDigest(
    'clinical-referral.issue',
    { tenantId, organizationId, actorId, intentId: dto.intent_id },
    learnerId,
    dto,
  );
}

/**
 * The only fields that leave the platform. The health record, diagnosis and
 * treatment are never part of a referral (BP-HEALTH-REFERRAL-001).
 */
function projectReferral(row: ReferralRow): ReferralProjection {
  return {
    referral_id: row.id,
    learner_ref: row.learner_id,
    recipient_ref: row.recipient_ref,
    purpose_code: row.purpose_code,
    minimum_summary: row.minimum_summary,
    version_no: row.version_no,
  };
}

/**
 * Dispatch outcome and clinician follow-up are separate fields. There is no
 * "received" value: the platform cannot prove the external clinician got it.
 */
export function toReferralResult(row: ReferralRow, replayed: boolean) {
  return {
    id: row.id,
    version_no: row.version_no,
    dispatch_state: row.dispatch_state,
    follow_up_state: row.follow_up_state,
    replayed,
  };
}

/**
 * A replayed intent must match the stored effect digest (operation, actor, school,
 * intent and content, FR-011). A reused intent for a different effect conflicts.
 */
export function assertReferralReplay(row: ReferralRow, digest: string): void {
  if (row.effect_digest !== digest) {
    throw new ConflictException(
      'This intent id was used for a different referral',
    );
  }
}

/**
 * An indeterminate dispatch is not repeatable: a referral whose outcome is unknown
 * is refused for any further change until it is reconciled (FR-011).
 */
export function assertDispatchReconciled(row: ReferralRow): void {
  if (row.dispatch_state === 'outcome_unknown') {
    throw new ConflictException(
      'Referral dispatch outcome is unknown; reconcile it before changing the referral',
    );
  }
}

/** Issuing and recipient authority are read now, from the current policy (never from the role). */
export async function assertReferralAuthority(
  authority: ReferralAuthorityPort,
  tenantId: string,
  organizationId: string,
  actorId: string,
  recipientRef: string,
): Promise<void> {
  const issuer = await authority.hasIssuingAuthority({
    tenantId,
    organizationId,
    actorId,
  });
  if (!issuer) {
    throw new ForbiddenException(
      'No current professional authority to issue this referral',
    );
  }
  const recipient = await authority.recipientHasAuthority({
    tenantId,
    organizationId,
    recipientRef,
  });
  if (!recipient) {
    throw new ForbiddenException(
      'Recipient has no current authority for this referral',
    );
  }
}

/**
 * The row is persisted as `pending` before any dispatch, so a lost response
 * stays `outcome_unknown` or `pending` and is never recorded as sent to the
 * recipient. With no adapter configured the referral is never sent.
 */
export async function dispatchReferralRow(
  prisma: PrismaService,
  dispatch: ReferralDispatchPort,
  row: ReferralRow,
): Promise<ReferralRow> {
  if (!dispatch.isConfigured()) return row;
  let state: 'sent' | 'refused' | 'outcome_unknown';
  try {
    state = await dispatch.send(projectReferral(row));
  } catch {
    state = 'outcome_unknown';
  }
  const recorded = await prisma.clinical_referrals.updateMany({
    where: {
      id: row.id,
      tenant_id: row.tenant_id,
      organization_id: row.organization_id,
      version_no: row.version_no,
    },
    data: { dispatch_state: state, updated_at: new Date() },
  });
  if (recorded.count !== 1) {
    throw new ConflictException(
      'Referral changed concurrently; reload the current version',
    );
  }
  return { ...row, dispatch_state: state };
}
