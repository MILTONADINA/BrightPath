import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requireOtherApplicant } from './applicant-identity.helper';
import { resolvePair } from './programme-identity.helper';
import { beforeEffect } from './tertiary-authority.helper';
import { loadCase } from './tertiary-case.helper';
import { stateConflict } from './tertiary-db.helper';
import { scopeWhere, type TertiaryCtx } from './tertiary-scope.helper';

export async function eligibleEnrolment(
  tx: Prisma.TransactionClient,
  ctx: TertiaryCtx,
  id: string,
) {
  const enrolment = await tx.tertiary_enrolments.findFirst({
    where: { id, ...scopeWhere(ctx), state: 'COMMITTED' },
    select: { case_id: true, learner_ref: true, state: true },
  });
  if (!enrolment)
    throw beforeEffect(
      new DomainException(
        ErrorCode.TERTIARY_ENROLMENT_NOT_COMMITTED,
        'An admission number is allocated only after the enrolment has committed',
      ),
    );
  const row = await loadCase(tx, ctx, enrolment.case_id);
  await requireOtherApplicant(tx, ctx, row);
  const pair = await resolvePair(tx, ctx, row);
  if (
    pair.reason !== null ||
    pair.learner.id !== enrolment.learner_ref ||
    row.status !== 'OFFER_ACCEPTED' ||
    row.evidence_status !== 'VALID'
  )
    throw beforeEffect(
      stateConflict(
        pair.reason ?? 'The accepted offer no longer matches the enrolment.',
      ),
    );
  return enrolment;
}
