import type { Prisma } from '@prisma/client';
import { isUUID } from 'class-validator';
import { scopeWhere, type TertiaryCtx } from './tertiary-scope.helper';

export type CaseIdentity = {
  applicant_ref: string;
  applicant_user_id: string | null;
  offering_id: string;
};

/** BM-348: only immutable ids identify an applicant or programme, never display names. */
export async function resolvePair(
  tx: Prisma.TransactionClient,
  ctx: TertiaryCtx,
  admission: CaseIdentity,
) {
  const scope = scopeWhere(ctx);
  const offering = await tx.tertiary_programme_offerings.findFirst({
    where: { ...scope, id: admission.offering_id },
    select: { programme_ref: true },
  });
  const learner = isUUID(admission.applicant_ref)
    ? await tx.students.findFirst({
        where: {
          ...scope,
          id: admission.applicant_ref,
          deleted_at: null,
          current_status: 'active',
        },
        select: {
          id: true,
          profile_id: true,
          first_name: true,
          last_name: true,
        },
      })
    : null;
  if (
    !learner ||
    (admission.applicant_user_id &&
      admission.applicant_user_id !== learner.profile_id)
  )
    return {
      reason: 'The offer does not identify one active learner in this school.',
    } as const;
  const programme =
    offering && isUUID(offering.programme_ref)
      ? await tx.academic_programs.findFirst({
          where: {
            tenant_id: ctx.tenantId,
            id: offering.programme_ref,
            is_active: true,
            academic_departments: { tenant_id: ctx.tenantId, faculties: scope },
          },
          select: {
            id: true,
            name: true,
            code: true,
            duration_years: true,
            program_type: true,
          },
        })
      : null;
  if (!programme)
    return {
      reason:
        'The offer does not identify one active academic programme in this school.',
    } as const;
  return { learner, programme, reason: null };
}
