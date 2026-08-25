import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { invoiceOrganizationWhere } from './finance-organization-scope.helper';

export async function findRecentInvoices(
  prisma: PrismaService,
  userId: string,
  limit: number,
  actorScope?: ActorOrganizationScope,
) {
  const user = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!user?.tenant_id) return [];

  return prisma.invoices.findMany({
    where: {
      tenant_id: user.tenant_id,
      deleted_at: null,
      ...invoiceOrganizationWhere(actorScope),
    },
    take: Math.min(Math.max(Number(limit) || 10, 1), 100),
    orderBy: { created_at: 'desc' },
    include: {
      students: {
        select: { first_name: true, last_name: true, admission_number: true },
      },
    },
  });
}
