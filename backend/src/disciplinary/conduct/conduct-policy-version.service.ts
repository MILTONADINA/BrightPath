import { Injectable, NotFoundException } from '@nestjs/common';
import { isAdmittedBySchoolGrant } from '../../auth/role-grants/school-grant-door.helper';
import type { RoleScopedRequest } from '../../auth/roles.guard';
import { assertOrganizationAccessibleToActor } from '../../common/organization-tenant-guard';
import { PrismaService } from '../../prisma/prisma.service';
import { DISCIPLINE_MANAGE_ROLES } from '../disciplinary-access';
import { CreateConductPolicyVersionDto } from '../dto/conduct-appeal.dto';
import { writeOncePerIntent } from './conduct-policy-intent.helper';

const CONDUCT_POLICY_ORG_MISSING = 'Organization not found';

export interface ConductPolicyVersionView {
  id: string;
  organization_id: string;
  jurisdiction: string;
  effective_from: string;
  effective_until: string | null;
  appeal_window_days: number | null;
  proof_standard: string | null;
  aggregate_min_cell_size: number | null;
  allowed_outcome_types: string[];
}

/** FR-025: the schools whose stored grant admitted this request, if one did. */
export function grantedSchools(request: RoleScopedRequest): string[] {
  return isAdmittedBySchoolGrant(request)
    ? (request.organizationScope?.organizationIds ?? [])
    : [];
}

/**
 * FR-015 / US-60.7: versioned conduct policy per school. A version is append-only
 * and its appeal window is configured, never defaulted. The school must belong
 * to the caller's tenant AND be covered by the caller's discipline-manage role rows.
 */
@Injectable()
export class ConductPolicyVersionService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    tenantId: string,
    actorId: string,
    dto: CreateConductPolicyVersionDto,
    granted: readonly string[] = [],
  ): Promise<ConductPolicyVersionView> {
    const school = await this.prisma.organizations.findFirst({
      where: { id: dto.organization_id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!school) throw new NotFoundException(CONDUCT_POLICY_ORG_MISSING);
    // AUTHFIELD-CONDUCT-001: same tenant is not the caller's school (ADR-006).
    // FR-025: a school the grant door admitted is already proven.
    if (!granted.includes(dto.organization_id))
      await assertOrganizationAccessibleToActor(
        this.prisma,
        tenantId,
        actorId,
        dto.organization_id,
        DISCIPLINE_MANAGE_ROLES,
      );
    return toPolicyView(
      await writeOncePerIntent(this.prisma, tenantId, actorId, dto),
    );
  }

  /** The version in force at `now` for this school, or null when none is configured. */
  async activeForSchool(
    tenantId: string,
    organizationId: string,
    now: Date,
  ): Promise<ConductPolicyVersionView | null> {
    const row = await this.prisma.conduct_policy_versions.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        effective_from: { lte: now },
        OR: [{ effective_until: null }, { effective_until: { gt: now } }],
      },
      orderBy: { effective_from: 'desc' },
    });
    return row ? toPolicyView(row) : null;
  }
}

export function toPolicyView(row: {
  id: string;
  organization_id: string;
  jurisdiction: string;
  effective_from: Date;
  effective_until: Date | null;
  appeal_window_days: number | null;
  proof_standard: string | null;
  aggregate_min_cell_size: number | null;
  allowed_outcome_types: string[] | null;
}): ConductPolicyVersionView {
  return {
    id: row.id,
    organization_id: row.organization_id,
    jurisdiction: row.jurisdiction,
    effective_from: row.effective_from.toISOString(),
    effective_until: row.effective_until
      ? row.effective_until.toISOString()
      : null,
    appeal_window_days: row.appeal_window_days,
    proof_standard: row.proof_standard,
    aggregate_min_cell_size: row.aggregate_min_cell_size,
    allowed_outcome_types: row.allowed_outcome_types ?? [],
  };
}
