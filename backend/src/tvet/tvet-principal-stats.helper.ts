import { PrismaService } from '../prisma/prisma.service';
import { TVET_PRINCIPAL_DASHBOARD_ROLES } from './tvet-dashboard-access';
import {
  competencyAssessmentOrganizationWhere,
  competencyUnitOrganizationWhere,
  resolveTvetOrganizationScope,
} from './tvet-organization-scope.helper';

export async function principalTvetStats(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
) {
  const scope = await resolveTvetOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    TVET_PRINCIPAL_DASHBOARD_ROLES,
  );
  const organizationWhere = scope.tenantWide
    ? {}
    : { organization_id: { in: scope.organizationIds } };
  const [students, staff, units, ongoing, trades, partners] = await Promise.all(
    [
      prisma.students.count({
        where: { tenant_id: tenantId, deleted_at: null, ...organizationWhere },
      }),
      prisma.staff.count({
        where: { tenant_id: tenantId, deleted_at: null, ...organizationWhere },
      }),
      prisma.competency_units.count({
        where: {
          tenant_id: tenantId,
          ...competencyUnitOrganizationWhere(scope),
        },
      }),
      prisma.industry_attachments.count({
        where: {
          tenant_id: tenantId,
          status: 'ongoing',
          ...(scope.tenantWide
            ? {}
            : { students: { organization_id: { in: scope.organizationIds } } }),
        },
      }),
      scope.tenantWide
        ? prisma.trade_departments.count({ where: { tenant_id: tenantId } })
        : Promise.resolve(0),
      scope.tenantWide
        ? prisma.industry_partners.count({ where: { tenant_id: tenantId } })
        : Promise.resolve(0),
    ],
  );
  return {
    students,
    instructors: staff,
    trades,
    partners,
    activeAttachments: ongoing,
    competencyUnits: units,
  };
}

export async function overviewTvetStats(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
) {
  const scope = await resolveTvetOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    TVET_PRINCIPAL_DASHBOARD_ROLES,
  );
  const unitWhere = {
    tenant_id: tenantId,
    ...competencyUnitOrganizationWhere(scope),
  };
  const assessmentWhere = {
    tenant_id: tenantId,
    ...competencyAssessmentOrganizationWhere(scope),
  };
  const attachmentWhere = {
    tenant_id: tenantId,
    ...(scope.tenantWide
      ? {}
      : { students: { organization_id: { in: scope.organizationIds } } }),
  };
  const [units, total, competent, ongoing, pending] = await Promise.all([
    prisma.competency_units.count({ where: unitWhere }),
    prisma.competency_assessments.count({ where: assessmentWhere }),
    prisma.competency_assessments.count({
      where: { ...assessmentWhere, overall_result: 'competent' },
    }),
    prisma.industry_attachments.count({
      where: { ...attachmentWhere, status: 'ongoing' },
    }),
    prisma.industry_attachments.count({
      where: { ...attachmentWhere, status: 'pending' },
    }),
  ]);
  return {
    totalCompetencyUnits: units,
    totalAssessments: total,
    competentAssessments: competent,
    competencyRate: total > 0 ? Math.round((competent / total) * 100) : 0,
    activeAttachments: ongoing,
    pendingAttachmentApprovals: pending,
  };
}
