import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assertOrganizationInTenant } from '../common/organization-tenant-guard';
import {
  computeInvoiceStats,
  emptyInvoiceStats,
  type InvoiceStatsScope,
} from './invoice-stats.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

function assertOrderedCalendarWindow(scope: InvoiceStatsScope): void {
  for (const [name, day] of [
    ['startDate', scope.startDate],
    ['endDate', scope.endDate],
  ] as const) {
    if (!day) continue;
    const parsed = new Date(`${day}T00:00:00.000Z`);
    if (
      Number.isNaN(parsed.getTime()) ||
      parsed.toISOString().slice(0, 10) !== day
    ) {
      throw new BadRequestException(`${name} is not a valid calendar day`);
    }
  }
  if (scope.startDate && scope.endDate && scope.startDate > scope.endDate) {
    throw new BadRequestException('startDate must not be after endDate');
  }
}

/** Resolve tenant + actor organization authority before the BYPASSRLS aggregate. */
export async function getActorScopedInvoiceStats(
  prisma: PrismaService,
  userId: string,
  scope: InvoiceStatsScope = {},
  actorScope?: ActorOrganizationScope,
) {
  assertOrderedCalendarWindow(scope);
  const user = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!user?.tenant_id) return emptyInvoiceStats();
  if (scope.organizationId) {
    await assertOrganizationInTenant(
      prisma,
      user.tenant_id,
      scope.organizationId,
      userId,
      ['admin', 'finance', 'platform_admin'],
    );
  }
  return computeInvoiceStats(prisma, user.tenant_id, scope, actorScope);
}
