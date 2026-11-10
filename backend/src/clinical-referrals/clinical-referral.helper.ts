import { ConflictException, ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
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
};

export type ReferralContent = {
  recipient_ref: string;
  purpose_code: string;
  minimum_summary: string;
};

/**
 * The only fields that leave the platform. The health record, diagnosis and
 * treatment are never part of a referral (BP-HEALTH-REFERRAL-001).
 */
export function projectReferral(row: ReferralRow): ReferralProjection {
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

/** A replayed intent must carry the same content; a reused intent for other content conflicts. */
export function assertReferralReplay(
  row: ReferralRow,
  actorId: string,
  learnerId: string,
  dto: ReferralContent,
): void {
  const same =
    row.issuer_actor_id === actorId &&
    row.learner_id === learnerId &&
    row.recipient_ref === dto.recipient_ref &&
    row.purpose_code === dto.purpose_code &&
    row.minimum_summary === dto.minimum_summary;
  if (!same) {
    throw new ConflictException(
      'This intent id was used for a different referral',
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
