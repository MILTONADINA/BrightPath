import { ForbiddenException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { OFFLINE_QUIZ_PROOF_KINDS } from '../../common/graph-lms-offline-experience-policy-helper';
import { unavailable } from '../access-grants/access-governance';
import type { LmsDiscussionContributionPort } from '../lms-discussion-contribution.port';
import {
  GOVERNED,
  type GovernedActor,
  type GovernedFamily,
  type GovernedRow,
} from './lms-governed-records.contract';
import { canonicalLmsId } from '../lms-canonical-id';

const ITEM_KINDS = ['contribution', 'safeguarding_evidence'];
/** A request bound, not a retention value. */
export const MAX_PLAN_ITEMS = 500;

export interface PlanItem {
  kind: string;
  contributionId: string;
}
export interface GovernedPayload {
  contributionId?: string;
  holdRef?: string;
  planKey?: string;
  policyRef?: string;
  items?: PlanItem[];
  profileId?: string;
  proofKind?: string;
  receiptRef?: string;
}

const filled = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;
const invalid = (): never => unavailable('LMS.GOVERNED.INVALID_RECORD');

/** The stored payload and the chain it versions; an incomplete one is refused. */
export function normalize(
  family: GovernedFamily,
  payload: GovernedPayload,
): { chainId: string; payload: GovernedPayload } {
  if (family === 'discussion-holds') {
    const { contributionId, holdRef } = payload;
    if (!filled(contributionId) || !filled(holdRef)) invalid();
    const id = canonicalLmsId(contributionId as string);
    return { chainId: id, payload: { contributionId: id, holdRef } };
  }
  if (family === 'discussion-retention') {
    const { planKey, policyRef } = payload;
    const items = payload.items?.map(({ kind, contributionId }) => ({
      kind,
      contributionId: filled(contributionId)
        ? canonicalLmsId(contributionId)
        : contributionId,
    }));
    if (
      !filled(planKey) ||
      !filled(policyRef) ||
      !items?.length ||
      items.length > MAX_PLAN_ITEMS ||
      items.some(
        (item) =>
          !ITEM_KINDS.includes(item.kind) || !filled(item.contributionId),
      ) ||
      new Set(items.map((item) => `${item.kind}:${item.contributionId}`))
        .size !== items.length
    )
      invalid();
    const key = canonicalLmsId(planKey as string);
    return {
      chainId: key,
      payload: { planKey: key, policyRef, items: items as PlanItem[] },
    };
  }
  const { profileId, proofKind, receiptRef } = payload;
  if (
    !filled(profileId) ||
    !filled(receiptRef) ||
    !OFFLINE_QUIZ_PROOF_KINDS.some((kind) => kind === proofKind)
  )
    invalid();
  return {
    chainId: `${profileId}:${proofKind}`,
    payload: { profileId, proofKind, receiptRef },
  };
}

/** A hold ends before it can be placed again; only what stands can be undone. */
export function assertAction(
  family: GovernedFamily,
  action: string,
  head: GovernedRow | null,
): void {
  const [start, stop] = GOVERNED[family].actions;
  if (action !== start && action !== stop) invalid();
  if (action === stop && head?.action !== start)
    unavailable('LMS.GOVERNED.NOTHING_IN_FORCE');
  if (
    family === 'discussion-holds' &&
    action === start &&
    head?.action === start
  )
    unavailable('LMS.GOVERNED.ALREADY_IN_FORCE');
}

/**
 * Every named contribution lives in this tenant and school, and nobody decides
 * about their own contribution.
 */
export async function assertSubjects(
  tx: Prisma.TransactionClient,
  contributions: LmsDiscussionContributionPort,
  actor: GovernedActor,
  payload: GovernedPayload,
  publishing: boolean,
): Promise<void> {
  const ids = payload.items
    ? payload.items.map((item) => item.contributionId)
    : payload.contributionId
      ? [payload.contributionId]
      : [];
  for (const id of new Set(ids)) {
    const found = await contributions.findContribution(
      tx,
      actor.tenantId,
      [actor.schoolId],
      id,
    );
    if (!found) unavailable('LMS.GOVERNED.CONTRIBUTION_NOT_FOUND');
    if (publishing && found.authorId === actor.personId)
      throw new ForbiddenException({
        code: 'LMS.GOVERNED.SELF_APPROVAL_DENIED',
      });
  }
}

/** Writes the record the existing readers use; returns its id. */
export async function project(
  tx: Prisma.TransactionClient,
  family: GovernedFamily,
  actor: GovernedActor,
  action: string,
  payload: GovernedPayload,
  head: GovernedRow | null,
  now: Date,
): Promise<string | null> {
  const scope = {
    tenant_id: actor.tenantId,
    organization_id: actor.schoolId,
  };
  const operation_id = GOVERNED[family].operation;
  if (family === 'discussion-holds') {
    if (action === 'place') {
      const hold = await tx.lms_discussion_holds.create({
        data: {
          ...scope,
          operation_id,
          contribution_id: payload.contributionId as string,
          hold_ref: payload.holdRef as string,
          created_by: actor.personId,
          released_at: null,
        },
      });
      return hold.id;
    }
    // Only the hold this chain placed; a hold from elsewhere keeps standing.
    const released = await tx.lms_discussion_holds.updateMany({
      where: { ...scope, id: head?.record_ref ?? '', released_at: null },
      data: { released_at: now, operation_id },
    });
    if (released.count !== 1) unavailable('LMS.GOVERNED.NOTHING_IN_FORCE');
    return head?.record_ref ?? null;
  }
  if (action === 'withdraw') return null;
  if (family === 'discussion-retention') {
    const plan = await tx.lms_discussion_retention_plans.create({
      data: {
        ...scope,
        operation_id,
        purpose: 'discussion_content',
        status: 'approved',
        policy_ref: payload.policyRef,
        approved_by: actor.personId,
        approved_at: now,
      },
    });
    await tx.lms_discussion_retention_plan_items.createMany({
      data: (payload.items as PlanItem[]).map((item) => ({
        ...scope,
        operation_id,
        plan_id: plan.id,
        item_kind: item.kind,
        contribution_id: item.contributionId,
      })),
    });
    return plan.id;
  }
  const key = {
    ...scope,
    profile_id: payload.profileId as string,
    proof_kind: payload.proofKind as string,
  };
  // Unique per kind and append-only: the record in force carries later receipts.
  const existing = await tx.lms_offline_quiz_proofs.findFirst({ where: key });
  if (existing) return existing.id;
  const proof = await tx.lms_offline_quiz_proofs.create({
    data: {
      ...key,
      operation_id,
      receipt_ref: payload.receiptRef as string,
    },
  });
  return proof.id;
}
