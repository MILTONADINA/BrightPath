import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { ALUMNI_DONOR_INCLUDE } from './alumni-events-tenant-guard';
import { contributionAlumniScopeWhere } from './alumni-organization-scope.helper';

export type AlumniContributionFilters = {
  alumniId?: string;
  type?: string;
  fromDate?: Date;
  toDate?: Date;
};

export function findAlumniContributions(
  prisma: PrismaService,
  tenantId: string,
  filters: AlumniContributionFilters | undefined,
  scope: ActorOrganizationScope | undefined,
) {
  const where: Prisma.alumni_contributionsWhereInput = {
    tenant_id: tenantId,
    ...contributionAlumniScopeWhere(scope),
  };
  if (filters?.alumniId) where.alumni_id = filters.alumniId;
  if (filters?.type) where.contribution_type = filters.type;
  if (filters?.fromDate || filters?.toDate) {
    where.contribution_date = {};
    if (filters.fromDate) where.contribution_date.gte = filters.fromDate;
    if (filters.toDate) where.contribution_date.lte = filters.toDate;
  }

  return prisma.alumni_contributions.findMany({
    where,
    include: ALUMNI_DONOR_INCLUDE,
    orderBy: { contribution_date: 'desc' },
    take: 100,
  });
}
