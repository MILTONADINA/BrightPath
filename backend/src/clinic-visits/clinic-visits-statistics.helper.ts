import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { clinicStudentScopeWhere } from './clinic-visit-organization-scope.helper';

/** Aggregate only visits whose leaf school (organization_id) is in actor scope. */
export async function getScopedClinicVisitStatistics(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
  startDate?: string,
  endDate?: string,
) {
  const where: Prisma.clinic_visitsWhereInput = {
    tenant_id: tenantId,
    deleted_at: null,
    restricted_at: null,
    ...clinicStudentScopeWhere(scope),
  };
  if (startDate || endDate) {
    where.visit_date = {
      ...(startDate ? { gte: new Date(`${startDate}T00:00:00Z`) } : {}),
      ...(endDate ? { lte: new Date(`${endDate}T00:00:00Z`) } : {}),
    };
  }
  const rows = await prisma.clinic_visits.findMany({
    // prisma-scan-allow-unbounded: scoped analytics must visit every matching
    // clinic row to derive byComplaint and referrals exactly.
    where,
    select: { complaint: true, status: true, referred_to: true },
  });
  const byComplaint: Record<string, number> = {};
  let referrals = 0;
  for (const row of rows) {
    const key = row.complaint?.trim() || 'Unspecified';
    byComplaint[key] = (byComplaint[key] ?? 0) + 1;
    if (row.status === 'referred' || row.referred_to) referrals += 1;
  }
  return { totalVisits: rows.length, byComplaint, referrals };
}
