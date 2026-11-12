import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { scopeCoversOrganization } from '../../common/organization-scope.helper';
import { DISCIPLINE_READ_ROLES } from '../disciplinary-access';
import { runConductGate } from './conduct-intake.helper';
import { resolveEvidenceScope } from './conduct-evidence-custody.helper';
import { ConductPolicyVersionService } from './conduct-policy-version.service';
import { suppressSmallCells } from './conduct-retention.policy';

/**
 * FR-014: aggregate conduct counts for one school with small-cell suppression so
 * differencing cannot identify a protected learner. The threshold is a school
 * policy value with no default: with none configured the read refuses (422
 * POLICY_MISSING) before any count is returned. The school is predicated on the
 * tenant and the caller's authority for it (ADR-006); a foreign school is 404.
 */
@Injectable()
export class ConductAggregateService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly policies: ConductPolicyVersionService,
  ) {}

  async learnerStatusCells(
    tenantId: string,
    actorId: string,
    organizationId: string,
    now: Date = new Date(),
  ) {
    const scope = await resolveEvidenceScope(
      this.prisma,
      tenantId,
      actorId,
      DISCIPLINE_READ_ROLES,
    );
    const school = await this.prisma.organizations.findFirst({
      where: { id: organizationId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!school || !scopeCoversOrganization(scope, school.id)) {
      throw new NotFoundException('School not found');
    }
    const policy = await this.policies.activeForSchool(
      tenantId,
      school.id,
      now,
    );
    const threshold = policy?.aggregate_min_cell_size ?? undefined;
    const grouped = await this.prisma.conduct_allegations.groupBy({
      by: ['learner_status'],
      where: { tenant_id: tenantId, organization_id: school.id },
      _count: { _all: true },
    });
    const cells = runConductGate(() =>
      suppressSmallCells(
        grouped.map((g) => ({ label: g.learner_status, count: g._count._all })),
        threshold,
      ),
    );
    return { organization_id: school.id, cells };
  }
}
