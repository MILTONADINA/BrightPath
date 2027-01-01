import { ConflictException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  membershipResourceNotFound,
  policyNotCurrent,
} from './learner-membership-errors.helper';
import type {
  ProgressionPolicyActor,
  ProgressionPolicyApproval,
} from './progression-policy-contract';

/** Half-open school-local date intervals. A replacement never rewrites decision references. */
export async function approveProgressionPolicy(
  tx: Prisma.TransactionClient,
  actor: ProgressionPolicyActor,
  input: ProgressionPolicyApproval,
) {
  const where = {
    tenant_id: actor.tenantId,
    organization_id: actor.organizationId,
  };
  const draft = await tx.progression_policy_versions.findFirst({
    where: { ...where, id: input.draft_id },
  });
  if (!draft) throw membershipResourceNotFound();
  const newest = await tx.progression_policy_versions.findFirst({
    where,
    orderBy: { version: 'desc' },
    select: { id: true },
  });
  if (newest?.id !== draft.id) throw policyNotCurrent();
  if (draft.status !== 'draft' || !draft.notice_ref || !draft.appeal_ref)
    throw policyNotCurrent();
  // The terminal approved interval is the only legal base; future schedules cannot be bypassed.
  const current = await tx.progression_policy_versions.findFirst({
    where: { ...where, status: 'approved' },
    orderBy: { effective_from: 'desc' },
  });
  if ((current?.id ?? null) !== input.base_version_id) throw policyNotCurrent();
  if (current) {
    if (
      draft.version <= current.version ||
      draft.effective_from <= current.effective_from ||
      (current.effective_to !== null &&
        draft.effective_from > current.effective_to)
    )
      throw policyNotCurrent();
    await tx.progression_policy_versions.updateMany({
      where: { ...where, id: current.id, status: 'approved' },
      data: { status: 'superseded', effective_to: draft.effective_from },
    });
  }
  const overlap = await tx.progression_policy_versions.findFirst({
    where: {
      ...where,
      status: { in: ['approved', 'superseded'] },
      ...(draft.effective_to
        ? { effective_from: { lt: draft.effective_to } }
        : {}),
      OR: [
        { effective_to: null },
        { effective_to: { gt: draft.effective_from } },
      ],
    },
    select: { id: true },
  });
  if (overlap)
    throw new ConflictException(
      'Progression policy effective intervals overlap.',
    );
  const changed = await tx.progression_policy_versions.updateMany({
    where: { ...where, id: draft.id, status: 'draft' },
    data: { status: 'approved', approved_by: actor.actorId },
  });
  if (changed.count !== 1) throw policyNotCurrent();
  return { ...draft, status: 'approved', approved_by: actor.actorId };
}
