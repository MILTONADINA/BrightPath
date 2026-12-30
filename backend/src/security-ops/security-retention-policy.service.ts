import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type {
  NamedLifecycleEndDto,
  NamedLifecycleIntentDto,
  NamedLifecyclePageQueryDto,
} from '../approver-grants/named-lifecycle.dto';
import {
  intentDigest,
  keysetPage,
  recordNotFound,
  replayed,
  staleVersion,
  type NamedLifecycleActor,
} from '../approver-grants/named-lifecycle.helper';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { PrismaService } from '../prisma/prisma.service';
import type { SecurityRetentionPolicyDraftDto } from './dto/security-retention-policy.dto';

const FAMILY = 'security.retention_policy';

type Row = Prisma.security_retention_policiesGetPayload<object>;
type DraftRow = Prisma.security_retention_policy_draftsGetPayload<object>;

const view = (row: Row) => ({
  id: row.id,
  organization_id: row.organization_id,
  version: row.version,
    record_kind: row.record_kind,
    retention_class: row.retention_class,
    period_days: row.period_days,
  published_by: row.created_by,
  created_at: row.created_at.toISOString(),
});

const draftView = (row: DraftRow) => ({
  id: row.id,
  organization_id: row.organization_id,
  base_version: row.base_version,
    record_kind: row.record_kind,
    retention_class: row.retention_class,
    period_days: row.period_days,
  drafted_by: row.drafted_by,
  created_at: row.created_at.toISOString(),
});

/**
 * Draft by one person the school named for `security.retention_policy`, publish
 * and end by a different named person. Every row is predicated on tenant and
 * school; versions are append-only.
 */
@Injectable()
export class SecurityRetentionPolicyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approvers: NamedApproverService,
  ) {}

  draft(actor: NamedLifecycleActor, dto: SecurityRetentionPolicyDraftDto) {
    const digest = intentDigest('draft', dto);
    return this.inSchool(actor, dto.organization_id, async (tx, scope) => {
      const prior = replayed(
        await tx.security_retention_policy_drafts.findFirst({
          where: { ...scope, drafted_by: actor.actorId, intent_id: dto.intent_id },
        }),
        digest,
      );
      if (prior) return draftView(prior);
      const head = await tx.security_retention_policies.findFirst({
        where: { ...scope, record_kind: dto.record_kind, retention_class: dto.retention_class },
        orderBy: { version: 'desc' },
        select: { version: true },
      });
      const row = await tx.security_retention_policy_drafts.create({
        data: {
          ...scope,
          record_kind: dto.record_kind, retention_class: dto.retention_class,
          period_days: dto.period_days,
          base_version: head?.version ?? 0,
          drafted_by: actor.actorId,
          intent_id: dto.intent_id,
          request_digest: digest,
        },
      });
      return draftView(row);
    });
  }

  publish(
    actor: NamedLifecycleActor,
    draftId: string,
    organizationId: string,
    dto: NamedLifecycleIntentDto,
  ) {
    const digest = intentDigest('publish', { ...dto, draftId });
    return this.inSchool(actor, organizationId, async (tx, scope) => {
      const prior = replayed(
        await tx.security_retention_policy_decisions.findFirst({
          where: { ...scope, decided_by: actor.actorId, intent_id: dto.intent_id },
        }),
        digest,
      );
      if (prior) return view(await this.policy(tx, scope, prior.policy_id));
      const draft = await tx.security_retention_policy_drafts.findFirst({
        where: { ...scope, id: draftId },
      });
      if (!draft) throw recordNotFound();
      await this.approvers.requireNamedApproverForWork(
        scope.organization_id,
        FAMILY,
        actor.actorId,
        [draft.drafted_by],
        tx,
      );
      const head = await tx.security_retention_policies.findFirst({
        where: { ...scope, record_kind: draft.record_kind, retention_class: draft.retention_class },
        orderBy: { version: 'desc' },
        select: { version: true },
      });
      if ((head?.version ?? 0) !== draft.base_version) throw staleVersion();
      const row = await tx.security_retention_policies.create({
        data: {
          ...scope,
          record_kind: draft.record_kind, retention_class: draft.retention_class,
            period_days: draft.period_days,
          version: draft.base_version + 1,
          created_by: actor.actorId,
        },
      });
      await tx.security_retention_policy_decisions.create({
        data: {
          ...scope,
          draft_id: draft.id,
          policy_id: row.id,
          decided_by: actor.actorId,
          intent_id: dto.intent_id,
          request_digest: digest,
        },
      });
      return view(row);
    });
  }

  /** Ends the latest version: its readers then behave as with no policy. */
  end(
    actor: NamedLifecycleActor,
    policyId: string,
    organizationId: string,
    dto: NamedLifecycleEndDto,
  ) {
    const digest = intentDigest('end', { ...dto, policyId });
    return this.inSchool(actor, organizationId, async (tx, scope) => {
      const done = await tx.security_retention_policy_ends.findFirst({
        where: { ...scope, policy_id: policyId },
      });
      if (done) {
        if (done.intent_id !== dto.intent_id || done.ended_by !== actor.actorId)
          throw staleVersion();
        replayed(done, digest);
        return endView(done);
      }
      const current = await this.policy(tx, scope, policyId);
      const head = await tx.security_retention_policies.findFirst({
        where: { ...scope, record_kind: current.record_kind, retention_class: current.retention_class },
        orderBy: { version: 'desc' },
        select: { id: true },
      });
      if (head?.id !== current.id) throw staleVersion();
      return endView(
        await tx.security_retention_policy_ends.create({
          data: {
            ...scope,
            policy_id: current.id,
            ended_by: actor.actorId,
            reason: dto.reason,
            intent_id: dto.intent_id,
            request_digest: digest,
          },
        }),
      );
    });
  }

  list(actor: NamedLifecycleActor, query: NamedLifecyclePageQueryDto) {
    return this.inSchool(actor, query.organization_id, async (tx, scope) => {
      const rows = await tx.security_retention_policies.findMany({
        where: { ...scope, ...(query.after ? { id: { gt: query.after } } : {}) },
        orderBy: { id: 'asc' },
        take: query.limit + 1,
      });
      const page = keysetPage(rows, query.limit);
      const ended = await tx.security_retention_policy_ends.findMany({
        where: { ...scope, policy_id: { in: page.data.map((r) => r.id) } },
        select: { policy_id: true },
        take: query.limit,
      });
      const gone = new Set(ended.map((r) => r.policy_id));
      return {
        data: page.data.map((r) => ({ ...view(r), ended: gone.has(r.id) })),
        meta: page.meta,
      };
    });
  }

  listDrafts(actor: NamedLifecycleActor, query: NamedLifecyclePageQueryDto) {
    return this.inSchool(actor, query.organization_id, async (tx, scope) => {
      const rows = await tx.security_retention_policy_drafts.findMany({
        where: { ...scope, ...(query.after ? { id: { gt: query.after } } : {}) },
        orderBy: { id: 'asc' },
        take: query.limit + 1,
      });
      const page = keysetPage(rows, query.limit);
      return { data: page.data.map(draftView), meta: page.meta };
    });
  }

  private async policy(
    tx: Prisma.TransactionClient,
    scope: { tenant_id: string; organization_id: string },
    id: string,
  ): Promise<Row> {
    const row = await tx.security_retention_policies.findFirst({ where: { ...scope, id } });
    if (!row) throw recordNotFound();
    return row;
  }

  /** The named-approver check runs first, inside the writing transaction. */
  private inSchool<T>(
    actor: NamedLifecycleActor,
    organizationId: string,
    effect: (
      tx: Prisma.TransactionClient,
      scope: { tenant_id: string; organization_id: string },
    ) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction(async (tx) => {
      await this.approvers.requireNamedApproverInTransaction(
        tx,
        actor.tenantId,
        organizationId,
        FAMILY,
        actor.actorId,
      );
      return effect(tx, {
        tenant_id: actor.tenantId,
        organization_id: organizationId,
      });
    });
  }
}

function endView(row: {
  policy_id: string;
  ended_by: string;
  reason: string;
  created_at: Date;
}) {
  return {
    policy_id: row.policy_id,
    ended_by: row.ended_by,
    reason: row.reason,
    created_at: row.created_at.toISOString(),
  };
}
