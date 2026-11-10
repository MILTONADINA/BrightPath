import type { PrismaService } from '../prisma/prisma.service';
import {
  assertWithinReadBound,
  boundedTake,
} from '../common/bounded-read.helper';
import { RESEARCH_FACT_READ_BOUND } from './research-read-bound.helper';
import type { ProposalVersionRow } from './university-research-proposal-version.helper';

/**
 * Every version of one project, tenant-predicated, oldest first. Versions are
 * append-only and never dropped, so the set is refused rather than truncated
 * once it passes the research read bound.
 */
export async function loadProposalVersionRows(
  prisma: PrismaService,
  tenantId: string,
  projectId: string,
): Promise<ProposalVersionRow[]> {
  const rows: ProposalVersionRow[] =
    await prisma.research_proposal_versions.findMany({
      where: { tenant_id: tenantId, project_id: projectId },
      orderBy: { version: 'asc' },
      take: boundedTake(RESEARCH_FACT_READ_BOUND),
    });
  assertWithinReadBound(rows, RESEARCH_FACT_READ_BOUND, 'Proposal versions');
  return rows;
}
