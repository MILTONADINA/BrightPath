import { UnprocessableEntityException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * FR-024 (BP-INSTITUTION-MODEL-SEMANTICS-001): a school class membership is the
 * model of a primary/secondary school only. A programme, module or credit
 * registration at a tertiary or TVET organization keeps its own schema and must
 * not be coerced into a class placement. Any other organization type gets an
 * explicit unavailable outcome instead of a silent membership.
 */
export async function assertClassMembershipInstitutionModel(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
): Promise<void> {
  const school = await prisma.organizations.findFirst({
    where: { id: organizationId, tenant_id: tenantId },
    select: { type: true },
  });
  if (school?.type !== 'school') {
    throw new UnprocessableEntityException(
      'academic.institution_model_unavailable',
    );
  }
}
