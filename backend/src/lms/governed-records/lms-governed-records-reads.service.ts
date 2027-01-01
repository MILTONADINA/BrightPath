import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  LmsGovernedAuthority,
  type GovernedActor,
  type GovernedRequest,
} from './lms-governed-authority';
import { contributionChoices } from './lms-governed-contributions.helper';
import {
  GOVERNED,
  type GovernedFamily,
  type GovernedRow,
} from './lms-governed-records.contract';
import { governedView } from './lms-governed-records.view';
import { contributionIds } from './lms-governed-rules';
import { subjectOf } from './lms-governed-records.store';

export const GOVERNED_PAGE = 50;

/** For a drafter or a named approver of the family, one page at a time. */
@Injectable()
export class LmsGovernedRecordsReads {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authority: LmsGovernedAuthority,
  ) {}

  /** Records newest first; with a chain, that chain's history. */
  async records(
    request: GovernedRequest,
    family: GovernedFamily,
    query: { schoolId: string; chainId?: string; after?: string },
  ) {
    const actor = await this.allow(request, family, query.schoolId);
    const found: GovernedRow[] =
      await this.prisma.lms_governed_records.findMany({
        where: {
          ...this.scope(actor, family),
          chain_id: query.chainId,
        },
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        include: { items: true },
        take: GOVERNED_PAGE + 1,
        ...(query.after ? { cursor: { id: query.after }, skip: 1 } : {}),
      });
    const rows = found.slice(0, GOVERNED_PAGE);
    const ids = [
      ...new Set(rows.flatMap((row) => contributionIds(subjectOf(row)))),
    ];
    const named = ids.length
      ? await contributionChoices(this.prisma, actor.tenantId, actor.schoolId, {
          ids,
          limit: ids.length,
        })
      : [];
    const labels = new Map(named.map((choice) => [choice.id, choice.label]));
    const heads = await this.heads(actor, family, rows);
    const items = await Promise.all(
      rows.map(async (row) => {
        const head = heads.get(row.chain_id);
        const inForce =
          row.stage === 'published' &&
          head?.id === row.id &&
          row.action === GOVERNED[family].actions[0];
        return {
          ...governedView(row),
          inForce,
          publishable: await this.publishable(actor, family, row, head),
          subjects: contributionIds(subjectOf(row)).map(
            (id) => labels.get(id) ?? 'A post that is no longer there',
          ),
        };
      }),
    );
    return {
      items,
      pagination: 'LIVE_KEYSET' as const,
      nextAfter: found.length > GOVERNED_PAGE ? rows[rows.length - 1].id : null,
    };
  }

  async contributions(
    request: GovernedRequest,
    family: GovernedFamily,
    query: { schoolId: string; after?: string },
  ) {
    const actor = await this.allow(request, family, query.schoolId);
    // Proof receipts name no post, so their holders are shown none.
    const rows =
      family === 'offline-quiz-proofs'
        ? []
        : await contributionChoices(
            this.prisma,
            actor.tenantId,
            actor.schoolId,
            { after: query.after, limit: GOVERNED_PAGE + 1 },
          );
    const items = rows.slice(0, GOVERNED_PAGE);
    return {
      items,
      pagination: 'LIVE_KEYSET' as const,
      nextAfter:
        rows.length > GOVERNED_PAGE ? items[items.length - 1].id : null,
    };
  }

  private async allow(
    request: GovernedRequest,
    family: GovernedFamily,
    schoolId: string,
  ) {
    const actor = await this.authority.actor(this.prisma, request, schoolId);
    await this.authority.requireReader(this.prisma, actor, family);
    return actor;
  }

  private scope(actor: GovernedActor, family: GovernedFamily) {
    return {
      tenant_id: actor.tenantId,
      organization_id: actor.schoolId,
      family: GOVERNED[family].stored,
    };
  }

  /** The version in force of every chain on the page. */
  private async heads(
    actor: GovernedActor,
    family: GovernedFamily,
    rows: readonly GovernedRow[],
  ) {
    const chains = [...new Set(rows.map((row) => row.chain_id))];
    const published: GovernedRow[] = chains.length
      ? await this.prisma.lms_governed_records.findMany({
          where: {
            ...this.scope(actor, family),
            stage: 'published',
            chain_id: { in: chains },
          },
          orderBy: [{ chain_id: 'asc' }, { version_no: 'desc' }],
          distinct: ['chain_id'],
          take: chains.length,
        })
      : [];
    return new Map(published.map((row) => [row.chain_id, row]));
  }

  /** Only the newest draft of the next version, and never the reader's own. */
  private async publishable(
    actor: GovernedActor,
    family: GovernedFamily,
    row: GovernedRow,
    head: GovernedRow | undefined,
  ): Promise<boolean> {
    if (
      row.stage !== 'draft' ||
      row.drafter_id === actor.personId ||
      row.version_no !== (head?.version_no ?? 0) + 1
    )
      return false;
    const newest = await this.prisma.lms_governed_records.findFirst({
      where: {
        ...this.scope(actor, family),
        stage: 'draft',
        chain_id: row.chain_id,
        version_no: row.version_no,
      },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      select: { id: true },
    });
    return newest?.id === row.id;
  }
}
