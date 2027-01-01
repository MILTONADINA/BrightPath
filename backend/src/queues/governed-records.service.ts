import { Injectable } from '@nestjs/common';
import { isUUID } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import {
  applyEvidenceHold,
  lockHoldTarget,
} from '../files/usage/governed-evidence-hold-apply.helper';
import { FILE_STATE } from '../files/usage/files-use-states';
import { applyRetention } from './governed-platform-policy';
import type { RecordQueryDto } from './dto/governed-record.dto';
import {
  deny,
  GovernedStandingGuard,
  type GovernedRequest,
  noEffect,
  type Standing,
} from './governed-standing.guard';
import {
  recordStore,
  type Content,
  type Decision,
  type Version,
} from './governed-store.helper';

type Action =
  | { content: Content; decision?: never; id?: never }
  | { content?: never; decision: Decision; id: string };

@Injectable()
export class GovernedRecordsService {
  constructor(
    private readonly db: PrismaService,
    private readonly guard: GovernedStandingGuard,
  ) {}

  private async choices({ school, family }: Standing, after?: string) {
    if (school) {
      if (after && !isUUID(after)) deny();
      const files = await this.db.file_objects.findMany({
        where: {
          ...school,
          state: FILE_STATE.USABLE,
          legal_hold: false,
          ...(after ? { id: { gt: after } } : {}),
        },
        orderBy: { id: 'asc' },
        take: 26,
        select: {
          id: true,
          purpose: true,
          created_at: true,
          content_type: true,
        },
      });
      return files.map((f) => ({
        value: f.id,
        label: `${f.purpose} · ${f.content_type} · ${f.created_at.toISOString()} · ${f.id.slice(-8)}`,
      }));
    }
    if (family !== 'job-retention') return [];
    const queues = await this.db.$queryRaw<
      { queue: string }[]
    >`SELECT DISTINCT queue FROM public.job_queue WHERE queue > ${after ?? ''} AND queue ~ '^[a-z][a-z0-9_.:-]{0,31}$' ORDER BY queue LIMIT 26`;
    return queues.map(({ queue }) => ({ value: queue, label: queue }));
  }

  async list(req: GovernedRequest, query: RecordQueryDto) {
    const scope = req.standing;
    const rows = await recordStore(this.db, scope).page(query.before);
    const choices = await this.choices(scope, query.after);
    return {
      pagination: 'LIVE_KEYSET' as const,
      data: rows.slice(0, 25).map((row) => ({
        id: row.id,
        subject: row.subject,
        state: row.state,
        reason: row.reason,
        own: scope.actor === row.author,
        first: row.first,
        second: row.second,
        expires: row.expires?.toISOString(),
        created: row.created.toISOString(),
      })),
      choices: choices.slice(0, 25),
      before: rows.length > 25 ? rows[24].ordinal : undefined,
      after: choices.length > 25 ? choices[24].value : undefined,
    };
  }

  write(req: GovernedRequest, intent: string, action: Action) {
    const { actor, school, family } = req.standing;
    return this.db.$transaction(async (tx) => {
      const store = recordStore(tx, req.standing);
      let row: Version | undefined;
      try {
        const lock = [family, school?.tenant_id, school?.organization_id].join(
          ':',
        );
        await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${lock},0))`;
        await this.guard.check(req, tx);
        const replay = await store.replay(
          intent,
          action.content,
          action.decision,
          action.id,
        );
        if (replay) return replay;
        if (action.decision) {
          row = await store.version(action.id);
          if ((actor === row.author) !== (action.decision === 'WITHDRAWN'))
            deny();
        }
        const content = action.content ?? row;
        if (!content) deny();
        if (action.decision !== 'WITHDRAWN') {
          if (school) await lockHoldTarget(tx, school, content);
          if (
            family === 'job-retention' &&
            !(await tx.job_queue.findFirst({
              where: { queue: content.subject },
              select: { id: true },
            }))
          )
            deny();
        }
        await this.guard.check(req, tx);
        if (
          action.decision !== 'WITHDRAWN' &&
          content.expires &&
          content.expires <= new Date()
        )
          deny();
      } catch (error) {
        return noEffect(error);
      }
      // Never release the key on an insert, projection or commit error.
      if (action.content) return store.draft(intent, action.content);
      if (!row) throw new Error('Missing publication version');
      const receipt = await store.decide(intent, row, action.decision);
      if (action.decision === 'PUBLISHED') {
        if (school) await applyEvidenceHold(tx, school, row);
        else await applyRetention(tx, family, row);
      }
      return receipt;
    });
  }
}
