import { Inject, Injectable } from '@nestjs/common';
import { SCHOOL_CAPABILITY_LABELS } from '../role-grants/school-capability.labels';
import { trackDutyWrite } from './duty-write.helper';
import { type Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  DUTY_RULE_AUTHORITY,
  type DutyRuleAuthority,
} from './duty-rule-authority.port';
import {
  assertMayActOnDutyRules,
  type DutyRuleStep,
} from './duty-rules-access.helper';
import {
  approveDutyDraft,
  publishDutyDraft,
} from './duty-rules-decisions.helper';
import { createPlatformDutyRuleRepository } from './duty-rules-platform.repository';
import { createSchoolDutyRuleRepository } from './duty-rules-school.repository';
import {
  canonicalPairs,
  digestOf,
  replay,
  stale,
} from './duty-rules.rules.helper';
import {
  type DutyPair,
  type DutyRuleActor,
  type DutyRuleRepository,
  type DutyRuleScope,
} from './duty-rules.types';

const PAGE_MAX = 100;

/** The closed school-capability catalogue, by the names schools see. */
const DUTIES = Object.entries(SCHOOL_CAPABILITY_LABELS).map(
  ([id, { label, group }]) => ({ id, label, group }),
);

/**
 * Draft, approve and publish duty-conflict rule versions (feature 82 FR-015,
 * FR-016). Authority is checked before any draft is read. Each step inserts one
 * fact; unique keys decide races and retries.
 */
@Injectable()
export class DutyRulesService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(DUTY_RULE_AUTHORITY)
    private readonly authority: DutyRuleAuthority,
  ) {}

  repository(
    scope: DutyRuleScope,
    db: Prisma.TransactionClient = this.prisma,
  ): DutyRuleRepository {
    return scope.kind === 'PLATFORM'
      ? createPlatformDutyRuleRepository(db)
      : createSchoolDutyRuleRepository(
          db,
          scope.tenantId,
          scope.organizationId,
        );
  }

  async draft(
    actor: DutyRuleActor,
    scope: DutyRuleScope,
    input: {
      intent_id: string;
      base_version: number;
      reason: string;
      pairs: DutyPair[];
    },
  ) {
    return this.deciding(
      actor,
      scope,
      async (repo) => {
        const content = {
          base_version: input.base_version,
          pairs: canonicalPairs(input.pairs),
          reason: input.reason,
        };
        const digest = digestOf([actor.principalId, content]);
        const prior = await repo.findDraftByIntent(input.intent_id);
        if (prior) return replay(prior, digest);
        if (input.base_version !== (await repo.latestVersionNo())) {
          stale('BASE_VERSION');
        }
        const row = await repo.insertDraft({
          ...content,
          drafted_by: actor.principalId,
          intent_id: input.intent_id,
          request_digest: digest,
        });
        if (row) return { ...row, replayed: false };
        const winner = await repo.findDraftByIntent(input.intent_id);
        return winner ? replay(winner, digest) : stale('CONCURRENT_WRITE');
      },
      'draft',
    );
  }

  approve(
    actor: DutyRuleActor,
    scope: DutyRuleScope,
    draftId: string,
    input: { intent_id: string },
  ) {
    return this.deciding(actor, scope, (repo) =>
      approveDutyDraft(repo, actor, draftId, input),
    );
  }

  publish(
    actor: DutyRuleActor,
    scope: DutyRuleScope,
    draftId: string,
    input: { intent_id: string; effective_from?: string },
  ) {
    const { authority } = this;
    return this.deciding(actor, scope, (repo, tx) =>
      publishDutyDraft({ authority, repo, tx, actor, scope }, draftId, input),
    );
  }

  async list(
    actor: DutyRuleActor,
    scope: DutyRuleScope,
    query: { take?: number; cursor?: string },
  ) {
    const repo = await this.authorized(actor, scope, 'read');
    const take = Math.min(query.take ?? PAGE_MAX, PAGE_MAX);
    const rows = await repo.listDrafts({
      take: take + 1,
      cursor: query.cursor,
    });
    const page = rows.slice(0, take);
    const items = await Promise.all(
      page.map(async (draft) => ({
        ...draft,
        approval: await repo.findApproval(draft.id),
        publication: await repo.findPublication(draft.id),
      })),
    );
    return {
      duties: DUTIES,
      current_version: await repo.latestVersionNo(),
      items,
      next_cursor: rows.length > take ? page[page.length - 1].id : null,
      pagination: 'LIVE_KEYSET' as const,
    };
  }

  /** The same refusal a write would give, for the guard before the step-up. */
  async assertStanding(
    actor: DutyRuleActor,
    scope: DutyRuleScope,
    step: DutyRuleStep,
  ): Promise<void> {
    await this.authorized(actor, scope, step);
  }

  /** One transaction holds the approver answer and the write it allows. */
  private deciding<T>(
    actor: DutyRuleActor,
    scope: DutyRuleScope,
    write: (
      repo: DutyRuleRepository,
      tx: Prisma.TransactionClient,
    ) => Promise<T>,
    step: DutyRuleStep = 'decide',
  ): Promise<T> {
    return this.prisma.$transaction(async (tx) => {
      const repo = this.repository(scope, tx);
      return trackDutyWrite(repo, async (tracked) => {
        await assertMayActOnDutyRules(
          this.authority,
          repo,
          actor,
          scope,
          step,
          tx,
        );
        return write(tracked, tx);
      });
    });
  }

  private async authorized(
    actor: DutyRuleActor,
    scope: DutyRuleScope,
    step: DutyRuleStep,
  ): Promise<DutyRuleRepository> {
    const repo = this.repository(scope);
    await assertMayActOnDutyRules(this.authority, repo, actor, scope, step);
    return repo;
  }
}
