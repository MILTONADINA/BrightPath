import { ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  boardingStudentWhere,
  TENANT_WIDE_BOARDING_SCOPE,
} from './boarding-organization-scope.helper';

/**
 * Return of a learner from leave. A return needs a recorded departure: approval
 * alone is not departure, so a return on an approved-only leave is an
 * out-of-order transition (FR-006 / FR-008 edge case).
 */
export async function recordExeatReturnTransition(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
) {
  const students = boardingStudentWhere(tenantId, scope);
  const request = await prisma.exeat_requests.findFirst({
    where: { id, tenant_id: tenantId, students },
  });
  if (!request) throw new NotFoundException('Exeat request not found');
  const transitioned = await prisma.exeat_requests.updateMany({
    where: { id, tenant_id: tenantId, status: 'departed', students },
    data: { status: 'returned', sign_in_time: new Date() },
  });
  if (transitioned.count === 0) {
    throw new ConflictException({
      code: 'TRANSITION_OUT_OF_ORDER',
      message: 'Return requires a recorded departure',
    });
  }
  return prisma.exeat_requests.findFirst({
    where: { id, tenant_id: tenantId, students },
  });
}
