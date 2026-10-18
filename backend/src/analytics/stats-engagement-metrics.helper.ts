import { PrismaService } from '../prisma/prisma.service';
import {
  type AnalyticsAccessContext,
  analyticsOrganizationWhere,
} from './analytics-access-scope.helper';

export async function tenantEngagementMetrics(
  prisma: PrismaService,
  tenantId: string,
) {
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const [logins, assignments] = await Promise.all([
    prisma.audit_logs.count({
      where: {
        tenant_id: tenantId,
        action: { contains: 'login' },
        created_at: { gte: thirtyDaysAgo },
      },
    }),
    prisma.assignment_submissions.count({
      where: { tenant_id: tenantId, submitted_at: { gte: thirtyDaysAgo } },
    }),
  ]);
  return { logins, assignmentSubmissions: assignments, period: '30d' };
}

export async function scopedStudentEnrollmentStats(
  prisma: PrismaService,
  tenantId: string,
  context?: AnalyticsAccessContext,
) {
  const countByStatus = (status: string) =>
    prisma.students.count({
      where: {
        tenant_id: tenantId,
        current_status: status,
        deleted_at: null,
        ...(context
          ? analyticsOrganizationWhere(context.organizationScope)
          : {}),
      },
    });
  const [active, graduated, withdrawn, transferred] = await Promise.all([
    countByStatus('active'),
    countByStatus('graduated'),
    countByStatus('withdrawn'),
    countByStatus('transferred'),
  ]);
  return { active, graduated, withdrawn, transferred };
}
