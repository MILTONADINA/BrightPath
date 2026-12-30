import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { securityAuditSubjectWhere } from '../audit/audit-school-scope.helper';

export async function readSettingsSecurityAuditLogs(
  prisma: PrismaService,
  tenantId: string,
  limit: number,
  scope: ActorOrganizationScope | undefined,
) {
  return prisma.security_audit_log.findMany({
    where: {
      tenant_id: tenantId,
      ...(await securityAuditSubjectWhere(prisma, tenantId, scope)),
    },
    orderBy: { created_at: 'desc' },
    take: Math.min(100, Math.max(1, Math.trunc(limit) || 100)),
  });
}
