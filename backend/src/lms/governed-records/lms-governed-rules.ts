import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { OFFLINE_QUIZ_PROOF_KINDS } from '../../common/graph-lms-offline-experience-policy-helper';
import type { LmsDiscussionContributionPort } from '../lms-discussion-contribution.port';
import {
  GOVERNED,
  type GovernedFamily,
  type GovernedRow,
  type GovernedSubject,
} from './lms-governed-records.contract';
import { deny, refuse } from './lms-governed-refusal';

/** The chain a draft versions. A new retention plan gets its key here. */
export function chainOf(
  family: GovernedFamily,
  subject: GovernedSubject,
  baseVersion: number,
): { chainId: string; subject: GovernedSubject } {
  const invalid = 'LMS.GOVERNED.INVALID_RECORD';
  if (family === 'discussion-holds') {
    const { contributionId } = subject;
    if (!contributionId) refuse(invalid);
    return { chainId: contributionId, subject: { contributionId } };
  }
  if (family === 'discussion-retention') {
    const { policyRef, items } = subject;
    const unique = new Set(
      items?.map((item) => `${item.kind}:${item.contributionId}`),
    );
    if (!policyRef?.trim() || !items?.length || unique.size !== items.length)
      refuse(invalid);
    if (!subject.planKey && baseVersion !== 0) refuse(invalid);
    const planKey = subject.planKey ?? randomUUID();
    return { chainId: planKey, subject: { planKey, policyRef, items } };
  }
  const { profileId, proofKind, receiptRef } = subject;
  if (
    !profileId ||
    !receiptRef?.trim() ||
    !OFFLINE_QUIZ_PROOF_KINDS.some((kind) => kind === proofKind)
  )
    refuse(invalid);
  return {
    chainId: `${profileId}:${proofKind}`,
    subject: { profileId, proofKind, receiptRef },
  };
}

/** A hold ends before it can be placed again; only what stands can be undone. */
export function assertAction(
  family: GovernedFamily,
  action: string,
  head: GovernedRow | null,
): void {
  const [start, stop] = GOVERNED[family].actions;
  if (action !== start && action !== stop)
    refuse('LMS.GOVERNED.INVALID_RECORD');
  if (action === stop && head?.action !== start)
    refuse('LMS.GOVERNED.NOTHING_IN_FORCE');
  if (
    family === 'discussion-holds' &&
    action === start &&
    head?.action === start
  )
    refuse('LMS.GOVERNED.ALREADY_IN_FORCE');
}

export const contributionIds = (subject: GovernedSubject): string[] => [
  ...new Set(
    subject.items?.map((item) => item.contributionId) ??
      (subject.contributionId ? [subject.contributionId] : []),
  ),
];

/**
 * Every named contribution lives in this tenant and school, and nobody decides
 * about their own contribution.
 */
export async function assertContributions(
  tx: Prisma.TransactionClient,
  contributions: LmsDiscussionContributionPort,
  actor: { tenantId: string; schoolId: string; personId: string },
  subject: GovernedSubject,
): Promise<void> {
  for (const id of contributionIds(subject)) {
    const found = await contributions.findContribution(
      tx,
      actor.tenantId,
      [actor.schoolId],
      id,
    );
    if (!found) refuse('LMS.GOVERNED.CONTRIBUTION_NOT_FOUND');
    if (found.authorId === actor.personId)
      deny('LMS.GOVERNED.SELF_APPROVAL_DENIED');
  }
}
