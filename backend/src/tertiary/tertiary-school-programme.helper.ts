import type { Prisma } from '@prisma/client';
import { beforeEffect } from './tertiary-authority.helper';
import { tertiaryNotFound, type TertiaryCtx } from './tertiary-scope.helper';

/** Active academic programmes run by this school, and no other. */
export function schoolProgrammeWhere(
  ctx: TertiaryCtx,
): Prisma.academic_programsWhereInput {
  return {
    tenant_id: ctx.tenantId,
    is_active: true,
    academic_departments: {
      tenant_id: ctx.tenantId,
      faculties: {
        tenant_id: ctx.tenantId,
        organization_id: ctx.organizationId,
      },
    },
  };
}

export async function requireSchoolProgramme(
  db: Pick<Prisma.TransactionClient, 'academic_programs'>,
  ctx: TertiaryCtx,
  id: string,
) {
  const found = await db.academic_programs.findFirst({
    where: { ...schoolProgrammeWhere(ctx), id },
    select: { id: true },
  });
  if (!found) throw beforeEffect(tertiaryNotFound('Programme'));
}
