import { Injectable } from '@nestjs/common';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';

/** Upper bound on the school choices returned in one response (pagination limit). */
export const FEE_POLICY_SCHOOL_LIMIT = 100;

export interface FeePolicySchoolOption {
  organization_id: string;
  name: string;
}

/**
 * The schools a caller may file a fee policy under (ADR-006: one leaf
 * organization per school). A school-scoped caller sees only its own schools;
 * a tenant-wide caller sees every active school in the tenant.
 */
@Injectable()
export class FeePolicySchoolsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
  ): Promise<{ data: FeePolicySchoolOption[] }> {
    const schoolScoped = !!scope && !scope.tenantWide;
    if (schoolScoped && scope.organizationIds.length === 0) {
      return { data: [] };
    }
    const rows = await this.prisma.schools.findMany({
      where: {
        tenant_id: tenantId,
        archived_at: null,
        OR: [{ is_active: true }, { is_active: null }],
        ...(schoolScoped
          ? { organization_id: { in: scope.organizationIds } }
          : {}),
      },
      select: { organization_id: true, name: true },
      orderBy: [{ name: 'asc' }, { organization_id: 'asc' }],
      take: FEE_POLICY_SCHOOL_LIMIT,
    });
    return { data: rows };
  }
}
