import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  GovernanceActor,
  GovernanceFamily,
} from './lms-governance.contract';
import { withValues } from './lms-governance-entries.helper';
import type { GovernanceVersion } from './lms-governance-store.port';
import { LmsGovernanceService } from './lms-governance.service';
import type { LmsGovernanceVersionDto } from './lms-governance.dto';
import {
  historyLimit,
  historyPage,
  olderThan,
  type HistoryWindow,
} from '../lms-history-page';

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
    page: HistoryWindow,
  ) {
    await this.governance.admitted(actor, family, 'read');
    const limit = historyLimit(page);
    const rows = await this.prisma.lms_governance_versions.findMany({
      where: {
        tenant_id: actor.tenantId,
        organization_id: actor.schoolId,
        family,
        version_no: olderThan(page),
      },
      orderBy: { version_no: 'desc' },
      take: limit + 1,
    });
    return historyPage(
      (await withValues(this.prisma, rows)).map(governanceView),
      limit,
    );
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
    return governanceView((await withValues(this.prisma, [row]))[0]);
  }
}
