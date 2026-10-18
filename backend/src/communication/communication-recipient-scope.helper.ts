import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

/** Resolve the school audience from the route-authorizing role rows. */
export async function resolveCommunicationRecipientScope(
  prisma: PrismaService,
  tenantId: string,
  requestedOrganizationId?: string,
  actorScope?: ActorOrganizationScope,
): Promise<string | null> {
  if (requestedOrganizationId) {
    if (
      actorScope &&
      !actorScope.tenantWide &&
      !actorScope.organizationIds.includes(requestedOrganizationId)
    ) {
      throw new ForbiddenException(
        'Recipient school is outside your role scope',
      );
    }
    return requestedOrganizationId;
  }

  if (actorScope && !actorScope.tenantWide) {
    if (actorScope.organizationIds.length === 1) {
      return actorScope.organizationIds[0];
    }
    if (actorScope.organizationIds.length === 0) {
      throw new ForbiddenException('No recipient school is authorized');
    }
    throw new BadRequestException(
      'Specify the school whose recipients you want',
    );
  }

  const organizations = await prisma.organizations.findMany({
    where: { tenant_id: tenantId },
    select: { id: true },
    take: 2,
  });
  if (organizations.length > 1) {
    throw new BadRequestException(
      'This tenant has more than one school; specify the school whose recipients you want',
    );
  }
  return null;
}
