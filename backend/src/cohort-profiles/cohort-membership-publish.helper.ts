/** The approval and transaction that publish a membership draft (FR-011). */
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { replayOrConflict } from './cohort-profiles-intent.helper';
import { isUniqueViolation, requestDigest } from './cohort-profiles-schema';
import {
  draftNotFound,
  effectiveFrom,
  transitionConflict,
  transitionNotPermitted,
} from './cohort-profile-lifecycle.helper';
import type { CohortProfileLifecycleAuthorityPort } from './cohort-profile-lifecycle.port';
import {
  beforeMembershipEffect,
  newestMembershipDraft,
} from './cohort-membership-preflight.helper';
import { writeControlAudit } from './control-plane-audit.helper';
import type { CohortProfilesMembershipPublishDto } from './dto/cohort-profiles-membership.dto';

export const MEMBERSHIP_DRAFT_SELECT = {
  id: true,
  tenant_id: true,
  cohort_key: true,
  status: true,
  base_version: true,
  reason: true,
  drafted_by: true,
  request_digest: true,
  created_at: true,
} as const;

export const MEMBERSHIP_VERSION_SELECT = {
  id: true,
  draft_id: true,
  tenant_id: true,
  cohort_key: true,
  status: true,
  version: true,
  effective_from: true,
  receipt_ref: true,
  drafted_by: true,
  approved_by: true,
  request_digest: true,
  created_at: true,
} as const;

interface Publication {
  draft: {
    id: string;
    tenant_id: string;
    cohort_key: string;
    status: string;
    base_version: number;
    drafted_by: string;
  };
  approverId: string;
  receiptRef: string;
  intentId: string;
  digest: string;
  effectiveFrom: Date;
}

/** The latest published version of one tenant and cohort, 0 when none. */
export async function latestMembershipVersion(
  db: Pick<Prisma.TransactionClient, 'cohort_membership_versions'>,
  tenantId: string,
  cohortKey: string,
): Promise<number> {
  const top = await db.cohort_membership_versions.findFirst({
    where: { tenant_id: tenantId, cohort_key: cohortKey },
    select: { version: true },
    orderBy: { version: 'desc' },
  });
  return top?.version ?? 0;
}

async function insertVersion(
  tx: Prisma.TransactionClient,
  request: Publication,
) {
  const { draft } = request;
  const published = await beforeMembershipEffect(() =>
    latestMembershipVersion(tx, draft.tenant_id, draft.cohort_key),
  );
  if (published !== draft.base_version) {
    throw Object.assign(transitionConflict('STALE_BASE'), {
      provenNoEffect: true,
    });
  }
  const row = await tx.cohort_membership_versions.create({
    data: {
      draft_id: draft.id,
      tenant_id: draft.tenant_id,
      cohort_key: draft.cohort_key,
      status: draft.status,
      version: published + 1,
      effective_from: request.effectiveFrom,
      receipt_ref: request.receiptRef,
      drafted_by: draft.drafted_by,
      approved_by: request.approverId,
      intent_id: request.intentId,
      request_digest: request.digest,
    },
    select: MEMBERSHIP_VERSION_SELECT,
  });
  await writeControlAudit(tx, {
    action: 'cohort.membership.published',
    resource_type: 'cohort_membership_version',
    resource_id: row.id,
    outcome_code: 'PUBLISHED',
    actor_id: request.approverId,
    details: { status: draft.status, version: row.version },
  });
  return row;
}

/** The caller has already passed the approver port. */
export async function publishMembershipDraft(
  prisma: PrismaService,
  authority: CohortProfileLifecycleAuthorityPort,
  actorId: string,
  draftId: string,
  dto: CohortProfilesMembershipPublishDto,
  check: (tx: Prisma.TransactionClient) => Promise<void>,
) {
  const digest = requestDigest('cohort.membership.publish', {
    ...dto,
    draftId,
    actorId,
  });
  const find = () =>
    prisma.cohort_membership_versions.findFirst({
      where: { tenant_id: dto.tenant_id, intent_id: dto.intent_id },
      select: MEMBERSHIP_VERSION_SELECT,
    });
  const replay = replayOrConflict(await find(), digest);
  if (replay) return replay;
  const request = await beforeMembershipEffect(async () => {
    const draft = await prisma.cohort_membership_drafts.findFirst({
      where: { id: draftId, tenant_id: dto.tenant_id },
      select: MEMBERSHIP_DRAFT_SELECT,
    });
    if (!draft) throw draftNotFound();
    if (!draft.drafted_by || draft.drafted_by === actorId) {
      throw transitionNotPermitted('APPROVER_IS_DRAFTER');
    }
    return {
      draft,
      approverId: actorId,
      receiptRef: dto.receipt_ref,
      intentId: dto.intent_id,
      digest,
      effectiveFrom: effectiveFrom(dto.effective_from, new Date()),
    };
  });
  const { draft } = request;
  try {
    return await prisma.$transaction(
      async (tx) => {
        await beforeMembershipEffect(async () => {
          if (!(await newestMembershipDraft(tx, draft)))
            throw transitionConflict('STALE_DRAFT');
          const verified = await authority.verifyChangeReceipt(
            {
              draft_id: draft.id,
              tenant_id: draft.tenant_id,
              cohort_key: draft.cohort_key,
              status: draft.status,
            },
            dto.receipt_ref,
            tx,
          );
          if (!verified) throw transitionNotPermitted('RECEIPT_UNVERIFIED');
        });
        await check(tx);
        return insertVersion(tx, request);
      },
      { isolationLevel: 'Serializable' },
    );
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const winner = replayOrConflict(await find(), digest);
    if (winner) return winner;
    throw transitionConflict('ALREADY_PUBLISHED');
  }
}
