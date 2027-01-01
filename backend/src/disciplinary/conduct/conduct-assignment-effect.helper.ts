import {
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { schoolMember } from '../../approver-grants/approver-grants-read.helper';
import type { DraftConductAssignmentDto } from './conduct-assignment.dto';
import { refuseLearnerAssignee, refuseOwnCase } from './conduct-learner.helper';
import type { ConductActor } from './conduct-live-approver.helper';
import { withReviewState } from './conduct-measure-review.helper';

/** The person who receives it: active, and a member of that school. */
export async function assertDraftSubject(
  tx: Prisma.TransactionClient,
  actor: ConductActor,
  school: string,
  personId: string,
): Promise<void> {
  const person = await tx.public_users.findFirst({
    where: { id: personId, tenant_id: actor.tenantId, status: 'active' },
    select: { id: true },
  });
  if (!person || !(await schoolMember(tx, actor.tenantId, school, personId)))
    throw new NotFoundException('Principal not found');
  await refuseLearnerAssignee(tx, actor.tenantId, personId);
}

const invalid = (code: string): never => {
  throw new UnprocessableEntityException({ code });
};

/** The learner of a measure never ends the responsibility for it. */
export async function refuseOwnMeasure(
  tx: Prisma.TransactionClient,
  actor: ConductActor,
  school: string,
  measureId: string,
): Promise<void> {
  const row = await tx.conduct_protective_measures.findFirst({
    where: {
      id: measureId,
      tenant_id: actor.tenantId,
      organization_id: school,
    },
    select: { student_id: true },
  });
  if (!row) throw new NotFoundException('Measure not found');
  await refuseOwnCase(tx, actor.tenantId, row.student_id, actor.principalId);
}

/** A measure of this school that is still in force, after its reviews. */
async function assertMeasureInForce(
  tx: Prisma.TransactionClient,
  actor: ConductActor,
  school: string,
  measureId: string,
): Promise<void> {
  const row = await tx.conduct_protective_measures.findFirst({
    where: {
      id: measureId,
      tenant_id: actor.tenantId,
      organization_id: school,
    },
  });
  if (!row) throw new NotFoundException('Measure not found');
  await refuseOwnCase(tx, actor.tenantId, row.student_id, actor.principalId);
  const now = new Date();
  const [view] = await withReviewState(tx, actor.tenantId, school, [row], now);
  if (view.status === 'ended' || new Date(view.expires_at) <= now)
    invalid('CONDUCT.MEASURE.NOT_IN_FORCE');
}

/** The stored columns of a draft, checked against the school's records. */
export async function assertDraftTarget(
  tx: Prisma.TransactionClient,
  actor: ConductActor,
  school: string,
  dto: DraftConductAssignmentDto,
) {
  if (dto.kind === 'MEASURE') {
    await assertMeasureInForce(tx, actor, school, dto.measure_id as string);
    return { measure_id: dto.measure_id as string };
  }
  const expiresAt = new Date(dto.expires_at as string);
  if (!(expiresAt > new Date())) invalid('CONDUCT.GRANT.EXPIRY_REQUIRED');
  return { partition: dto.partition as string, expires_at: expiresAt };
}

/**
 * What approval makes true. A purpose draft becomes the grant every conduct
 * read already obeys; a measure draft takes effect on its own row.
 */
export async function takeEffect(
  tx: Prisma.TransactionClient,
  actor: ConductActor,
  school: string,
  draft: {
    kind: string;
    subject_user_id: string;
    partition: string | null;
    measure_id: string | null;
    expires_at: Date | null;
    reason_code: string;
    drafted_by: string;
  },
  nominationId: string,
): Promise<string | null> {
  await assertDraftSubject(tx, actor, school, draft.subject_user_id);
  if (draft.kind === 'MEASURE') {
    await assertMeasureInForce(tx, actor, school, draft.measure_id as string);
    return null;
  }
  const now = new Date();
  if (!draft.expires_at || draft.expires_at <= now)
    invalid('CONDUCT.GRANT.EXPIRY_REQUIRED');
  const policy = await tx.conduct_policy_versions.findFirst({
    where: {
      tenant_id: actor.tenantId,
      organization_id: school,
      effective_from: { lte: now },
      OR: [{ effective_until: null }, { effective_until: { gt: now } }],
    },
    orderBy: [{ effective_from: 'desc' }, { id: 'desc' }],
    select: { id: true },
  });
  if (!policy) invalid('CONDUCT.POLICY.NOT_IN_FORCE');
  const grant = await tx.conduct_purpose_grants.create({
    data: {
      tenant_id: actor.tenantId,
      organization_id: school,
      principal_id: draft.subject_user_id,
      partition: draft.partition as string,
      reason_code: draft.reason_code,
      granted_by: draft.drafted_by,
      expires_at: draft.expires_at,
      policy_version_id: (policy as { id: string }).id,
      authority_grant_id: nominationId,
    },
    select: { id: true },
  });
  return grant.id;
}
