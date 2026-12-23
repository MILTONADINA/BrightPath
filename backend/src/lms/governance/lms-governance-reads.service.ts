import { Injectable, NotFoundException } from '@nestjs/common';
import { pageWindow, type PageWindow } from '../../common/dto/page-window.dto';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  GovernanceActor,
  GovernanceFamily,
} from './lms-governance.contract';
import type { GovernanceVersion } from './lms-governance-store.port';
import { LmsGovernanceService } from './lms-governance.service';
import type { LmsGovernanceVersionDto } from './lms-governance.dto';

/** Explicit projection: no actor, subject, reason, source or tenant column. */
export function governanceView(
  row: GovernanceVersion,
): LmsGovernanceVersionDto {
  return {
    id: row.id,
    version: row.version_no,
    state: row.state,
    profileVersion: row.profile_version,
    artifactRef: row.artifact_ref,
    effectiveFrom: row.effective_from,
    effectiveTo: row.effective_to,
    values: row.values,
  };
}

/** Immutable history: an exact version never changes when a newer one appears. */
@Injectable()
export class LmsGovernanceReads {
  constructor(
    private readonly prisma: PrismaService,
    private readonly governance: LmsGovernanceService,
  ) {}

  async current(actor: GovernanceActor, family: GovernanceFamily) {
    return governanceView(await this.governance.current(actor, family));
  }

  async history(
    actor: GovernanceActor,
    family: GovernanceFamily,
    page: PageWindow,
  ) {
    await this.governance.admitted(actor, family, 'read');
    const bounds = pageWindow(page.page, page.limit);
    const rows = await this.prisma.lms_governance_versions.findMany({
      where: {
        tenant_id: actor.tenantId,
        organization_id: actor.schoolId,
        family,
      },
      orderBy: { version_no: 'desc' },
      skip: bounds.skip,
      // A page, not a complete read: the ceiling is PAGE_WINDOW_MAX_LIMIT.
      take: bounds.take,
    });
    return rows.map(governanceView);
  }

  async version(
    actor: GovernanceActor,
    family: GovernanceFamily,
    version: number,
  ) {
    await this.governance.admitted(actor, family, 'read');
    const row = await this.prisma.lms_governance_versions.findFirst({
      where: {
        tenant_id: actor.tenantId,
        organization_id: actor.schoolId,
        family,
        version_no: version,
      },
    });
    if (!row) throw new NotFoundException();
    return governanceView(row);
  }
}
