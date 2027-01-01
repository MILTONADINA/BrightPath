import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { unavailable } from '../access-grants/access-governance';
import { canonicalLmsId } from '../lms-canonical-id';
import { headRecord, unexpired } from './lms-governed-in-force.helper';
import { governedView, governedViews } from './lms-governed-records.view';
import {
  GOVERNED,
  LMS_GOVERNED_AUTHORITY,
  type GovernedActor,
  type GovernedFamily,
  type GovernedRow,
  type LmsGovernedAuthority,
} from './lms-governed-records.contract';
import {
  historyLimit,
  historyPage,
  olderThan,
  type HistoryWindow,
} from '../lms-history-page';

/** Two families chain on a record id, matched in one case (a proof's is text). */
const chainKey = (family: GovernedFamily, chainId: string) =>
  family === 'offline-quiz-proofs' ? chainId : canonicalLmsId(chainId);

/** Records for the family's named approver: in force, history, exact, draft. */
@Injectable()
export class LmsGovernedRecordsReads {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(LMS_GOVERNED_AUTHORITY)
    private readonly authority: LmsGovernedAuthority,
  ) {}

  async current(actor: GovernedActor, family: GovernedFamily, chainId: string) {
    await this.allow(actor, family);
    const head = await headRecord(
      this.prisma,
      actor.tenantId,
      actor.schoolId,
      GOVERNED[family].stored,
      chainKey(family, chainId),
    );
    // A release or withdrawal is in the history, not in force.
    if (
      head?.action !== GOVERNED[family].actions[0] ||
      !unexpired(head, new Date())
    )
      unavailable('LMS.GOVERNED.NOT_IN_FORCE');
    return governedView(this.prisma, actor, head);
  }

  async history(
    actor: GovernedActor,
    family: GovernedFamily,
    chainId: string,
    window: HistoryWindow,
  ) {
    await this.allow(actor, family);
    const limit = historyLimit(window);
    const rows: GovernedRow[] = await this.prisma.lms_governed_records.findMany(
      {
        where: {
          tenant_id: actor.tenantId,
          organization_id: actor.schoolId,
          family: GOVERNED[family].stored,
          chain_id: chainKey(family, chainId),
          stage: 'published',
          version_no: olderThan(window),
        },
        orderBy: { version_no: 'desc' },
        take: limit + 1,
      },
    );
    return historyPage(await governedViews(this.prisma, actor, rows), limit);
  }

  async exact(
    actor: GovernedActor,
    family: GovernedFamily,
    chainId: string,
    version: number,
  ) {
    await this.allow(actor, family);
    return this.one(actor, family, {
      chain_id: chainKey(family, chainId),
      version_no: version,
      stage: 'published',
    });
  }

  async draft(actor: GovernedActor, family: GovernedFamily, id: string) {
    await this.allow(actor, family);
    return this.one(actor, family, { id, stage: 'draft' });
  }

  /** Page the candidates, not the filtered results: an empty page can have a successor. */
  async pending(
    actor: GovernedActor,
    { after, limit = 10 }: { after?: string; limit?: number },
  ) {
    const family = GOVERNED['offline-quiz-proofs'].stored;
    const where = {
      tenant_id: actor.tenantId,
      organization_id: actor.schoolId,
      family,
      stage: 'draft',
    };
    const rows = await this.prisma.lms_governed_records.findMany({
      where: { ...where, id: after ? { lt: after } : undefined },
      orderBy: { id: 'desc' },
      take: limit + 1,
    });
    const waiting: GovernedRow[] = [];
    for (const row of rows.slice(0, limit)) {
      if (row.drafter_id === actor.personId) continue;
      const head = await headRecord(
        this.prisma,
        actor.tenantId,
        actor.schoolId,
        family,
        row.chain_id,
      );
      if ((head?.version_no ?? 0) !== row.version_no - 1) continue;
      const latest = await this.prisma.lms_governed_records.findFirst({
        where: { ...where, chain_id: row.chain_id, version_no: row.version_no },
        orderBy: { created_at: 'desc' },
        select: { id: true },
      });
      if (latest?.id === row.id) waiting.push(row);
    }
    return {
      pagination: 'LIVE_KEYSET' as const,
      items: await governedViews(this.prisma, actor, waiting),
      nextAfter: rows.length > limit ? rows[limit - 1].id : null,
    };
  }

  private async one(
    actor: GovernedActor,
    family: GovernedFamily,
    filter: {
      id?: string;
      chain_id?: string;
      version_no?: number;
      stage: string;
    },
  ) {
    const row: GovernedRow | null =
      await this.prisma.lms_governed_records.findFirst({
        where: {
          ...filter,
          tenant_id: actor.tenantId,
          organization_id: actor.schoolId,
          family: GOVERNED[family].stored,
        },
      });
    if (!row) throw new NotFoundException();
    return governedView(this.prisma, actor, row);
  }

  private allow(actor: GovernedActor, family: GovernedFamily) {
    return this.authority.requireNamedApprover(
      actor.schoolId,
      GOVERNED[family].approver,
      actor.personId,
    );
  }
}
