import { PrismaService } from '../prisma/prisma.service';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { assertContributionInScope } from './alumni-organization-scope.helper';

export async function acknowledgeAlumniContribution(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  scope: ActorOrganizationScope | undefined,
) {
  await assertContributionInScope(prisma, tenantId, id, scope);
  return prisma.alumni_contributions.update({
    where: { id },
    data: {
      acknowledgment_sent: true,
      acknowledgment_date: await startOfTenantLocalDay(prisma, tenantId),
      updated_at: new Date(),
    },
  });
}
