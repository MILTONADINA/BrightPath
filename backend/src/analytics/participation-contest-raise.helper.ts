import { NotFoundException } from '@nestjs/common';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import type { CapabilityAccessContext } from './analytics-capability-context.helper';
import type { ParticipationContestsService } from './participation-contests.service';

/**
 * FR-003: raise a contest against one indicator value. Shared by the spec path
 * POST /analytics/participation/indicators/:valueId/contests and the existing
 * POST /analytics/participation/contests (value id in the body).
 *
 * The value is read tenant-scoped first and its school comes from the stored
 * row, never from the client. A learner contesting their own value is
 * authorised by the learner row (profile_id) inside the store; every other
 * caller must cover the value's school. The service then predicates tenant,
 * school and value on every read and write.
 */
export async function raiseContestForValue(
  prisma: PrismaService,
  contests: ParticipationContestsService,
  context: CapabilityAccessContext,
  input: { valueId: string; reason: string; intentId: string },
): Promise<{ contestId: string }> {
  const value = await prisma.participation_indicator_values.findFirst({
    where: { id: input.valueId, tenant_id: context.tenantId },
    select: { organization_id: true, student_id: true },
  });
  if (!value) {
    throw new NotFoundException({ code: 'PARTICIPATION.VALUE.NOT_FOUND' });
  }
  const ownLearner = await prisma.students.findFirst({
    where: {
      id: value.student_id,
      tenant_id: context.tenantId,
      organization_id: value.organization_id,
      profile_id: context.userId,
      deleted_at: null,
    },
    select: { id: true },
  });
  if (!ownLearner) {
    assertScopeCoversOrganization(
      context.organizationScope,
      value.organization_id,
      'that school',
    );
  }
  return contests.raiseContest(
    { tenantId: context.tenantId, organizationId: value.organization_id },
    context.userId,
    input,
  );
}
