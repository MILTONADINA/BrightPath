import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  DUTY_RULE_AUTHORITY,
  type DutyRuleAuthority,
} from './duty-rule-authority.port';
import {
  assertMayActOnDutyRules,
  assertMayPublish,
  type DutyRuleStep,
} from './duty-rules-access.helper';
import { createPlatformDutyRuleRepository } from './duty-rules-platform.repository';
import { createSchoolDutyRuleRepository } from './duty-rules-school.repository';
import {
  canonicalPairs,
  denied,
  digestOf,
  notFound,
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

  repository(scope: DutyRuleScope): DutyRuleRepository {
    return scope.kind === 'PLATFORM'
      ? createPlatformDutyRuleRepository(this.prisma)
      : createSchoolDutyRuleRepository(
          this.prisma,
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
    const repo = await this.authorized(actor, scope, 'draft');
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
  }

  async approve(
    actor: DutyRuleActor,
    scope: DutyRuleScope,
    draftId: string,
    input: { intent_id: string },
  ) {
    const repo = await this.authorized(actor, scope, 'decide');
    const digest = digestOf([actor.principalId, draftId]);
    const prior = await repo.findApprovalByIntent(input.intent_id);
    if (prior) return replay(prior, digest);
    const draft = (await repo.findDraft(draftId)) ?? notFound();
    if (draft.drafted_by === actor.principalId) denied('OWN_DRAFT');
    if (await repo.findApproval(draftId)) stale('ALREADY_APPROVED');
    const row = await repo.insertApproval({
      draft_id: draftId,
      drafted_by: draft.drafted_by,
      approved_by: actor.principalId,
      intent_id: input.intent_id,
      request_digest: digest,
    });
    if (row) return { ...row, replayed: false };
    const winner = await repo.findApprovalByIntent(input.intent_id);
    return winner ? replay(winner, digest) : stale('CONCURRENT_WRITE');
  }

  async publish(
    actor: DutyRuleActor,
    scope: DutyRuleScope,
    draftId: string,
    input: { intent_id: string; effective_from?: string },
  ) {
    const repo = await this.authorized(actor, scope, 'decide');
    const digest = digestOf([
      actor.principalId,
      draftId,
      input.effective_from ?? null,
    ]);
    const prior = await repo.findPublicationByIntent(input.intent_id);
    if (prior) return replay(prior, digest);
    const draft = (await repo.findDraft(draftId)) ?? notFound();
    const approval =
      (await repo.findApproval(draftId)) ?? stale('NOT_APPROVED');
    await assertMayPublish(this.authority, actor, scope, draft, approval);
    if (draft.base_version !== (await repo.latestVersionNo())) {
      stale('BASE_VERSION');
    }
    const row = await repo.insertPublication({
      draft_id: draftId,
      drafted_by: draft.drafted_by,
      approved_by: approval.approved_by,
      version_no: draft.base_version + 1,
      published_by: actor.principalId,
      effective_from: input.effective_from
        ? new Date(input.effective_from)
        : null,
      intent_id: input.intent_id,
      request_digest: digest,
    });
    if (row) return { ...row, replayed: false };
    const winner = await repo.findPublicationByIntent(input.intent_id);
    return winner ? replay(winner, digest) : stale('CONCURRENT_WRITE');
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
      current_version: await repo.latestVersionNo(),
      items,
      next_cursor: rows.length > take ? page[page.length - 1].id : null,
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
