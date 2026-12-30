import { ConflictException } from '@nestjs/common';
import type { PrismaClient } from '@prisma/client';
import type { NamedApproverPort } from '../approver-grants/named-approver.service';
import { membershipResourceNotFound } from './learner-membership-errors.helper';
import { requirePolicyAuthor } from './progression-policy-author.helper';
import type { ProgressionPolicyActor } from './progression-policy-contract';
import { policySnapshot } from './progression-policy-view.helper';

type Client = Pick<PrismaClient, '$transaction'>;

const schoolOf = (actor: ProgressionPolicyActor) => ({
  tenant_id: actor.tenantId,
  organization_id: actor.organizationId,
});

/** One version of the caller's school; absent and out of scope read alike. */
export function readPolicyVersion(
  prisma: Client,
  actor: ProgressionPolicyActor,
  approvers: NamedApproverPort,
  id: string,
) {
  return prisma.$transaction(async (tx) => {
    await requirePolicyAuthor(tx, actor, approvers);
    const row = await tx.progression_policy_versions.findFirst({
      where: { ...schoolOf(actor), id },
    });
    if (!row) throw membershipResourceNotFound();
    return policySnapshot(row);
  });
}

/** Keyset page over the school's version numbers, at most 100, with completeness. */
export async function listPolicyVersions(
  prisma: Client,
  actor: ProgressionPolicyActor,
  approvers: NamedApproverPort,
  limit: number,
  afterVersion: number,
) {
  if (
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100 ||
    !Number.isInteger(afterVersion) ||
    afterVersion < 0
  ) {
    throw new ConflictException('Invalid policy page.');
  }
  return prisma.$transaction(async (tx) => {
    await requirePolicyAuthor(tx, actor, approvers);
    const rows = await tx.progression_policy_versions.findMany({
      where: { ...schoolOf(actor), version: { gt: afterVersion } },
      orderBy: { version: 'asc' },
      take: limit + 1,
    });
    const page = rows.slice(0, limit);
    const more = rows.length > limit;
    return {
      data: page.map((row) => policySnapshot(row)),
      next_cursor: more ? page[page.length - 1].version : null,
      pagination: 'LIVE_KEYSET' as const,
      complete: !more,
    };
  });
}
