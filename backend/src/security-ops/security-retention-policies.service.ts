import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  applyOnce,
  intentDigest,
} from '../common/security-content/governed-record.helper';
import { securityIntentConflict } from './security-governance-conflict.helper';
import {
  auditGovernedRecord,
  pageByField,
  schoolScope,
  type PageQuery,
} from './security-governance.helper';
import { SecurityGovernanceAccess } from './security-governance-access.service';
import { hasFreshFactor, requireFreshFactor } from './security-step-up.helper';
import { latestRetentionPolicy } from './security-incident-evidence.helper';
import type { SecurityActor } from './security-operations.helper';
import {
  latestRetentionVersion,
  publishRetentionPolicy,
  type RetentionRecordKind,
} from './security-retention-publish.helper';
import {
  ANY_KIND,
  KIND_CAPABILITY,
  type RetentionPolicyDraftInput,
} from './security-retention-kinds.helper';

export type { RetentionPolicyDraftInput };

const FAMILY = 'security.retention_policy';

/** Feature 33 FR-030: the lifecycle of the retention policies. */
@Injectable()
export class SecurityRetentionPoliciesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: SecurityGovernanceAccess,
  ) {}

  async draft(actor: SecurityActor, input: RetentionPolicyDraftInput) {
    // Read from the store, never from the request's snapshot.
    const may = async (db: Parameters<typeof hasFreshFactor>[0]) =>
      this.access.requireCapability(
        actor,
        [KIND_CAPABILITY[input.record_kind]],
        await hasFreshFactor(db, actor.userId, actor.sessionId),
      );
    await may(this.prisma);
    const scope = schoolScope(actor);
    const content = {
      record_kind: input.record_kind,
      retention_class: input.retention_class.trim(),
      period_days: input.period_days,
      reason: input.reason,
    };
    const digest = intentDigest('retention-policy.draft', {
      ...scope,
      actor: actor.userId,
      content,
    });
    return applyOnce({
      digest,
      find: () =>
        this.prisma.security_retention_policy_drafts.findFirst({
          where: { ...scope, intent_id: input.intent_id },
        }),
      collided: securityIntentConflict,
      effect: () =>
        this.prisma.$transaction(async (tx) => {
          await may(tx);
          const draft = await tx.security_retention_policy_drafts.create({
            data: {
              ...scope,
              ...content,
              base_version: await latestRetentionVersion(
                tx,
                actor,
                content.record_kind,
                content.retention_class,
              ),
              drafted_by: actor.userId,
              intent_id: input.intent_id,
              request_digest: digest,
              created_at: new Date(),
            },
          });
          await auditGovernedRecord(
            tx,
            actor,
            'security.retention_policy.drafted',
            'SecurityRetentionPolicyDraft',
            draft.id,
          );
          return draft;
        }),
    });
  }

  async publish(
    actor: SecurityActor,
    draftId: string,
    body: { intent_id: string; reason: string },
  ) {
    await requireFreshFactor(this.prisma, actor.userId, actor.sessionId);
    await this.access.requirePublisher(actor, FAMILY);
    return publishRetentionPolicy(
      this.prisma,
      actor,
      draftId,
      body,
      new Date(),
      async (tx) => {
        await requireFreshFactor(tx, actor.userId, actor.sessionId);
        await this.access.requirePublisher(actor, FAMILY, tx);
      },
    );
  }

  async listDrafts(actor: SecurityActor, query: PageQuery) {
    await this.access.requireReader(actor, FAMILY, ANY_KIND);
    const scope = schoolScope(actor);
    const page = await pageByField(
      query,
      'created_at',
      (id) =>
        this.prisma.security_retention_policy_drafts.findFirst({
          where: { ...scope, id },
        }),
      (after, orderBy, take) =>
        this.prisma.security_retention_policy_drafts.findMany({
          where: { ...scope, ...after },
          orderBy,
          take,
        }),
    );
    const published =
      await this.prisma.security_retention_policy_publications.findMany({
        where: { ...scope, draft_id: { in: page.data.map((d) => d.id) } },
        take: 100,
      });
    const done = new Set(published.map((p) => p.draft_id));
    return {
      ...page,
      data: page.data.map((d) => ({ ...d, published: done.has(d.id) })),
    };
  }

  /** Every published version of one kind of record, newest first. */
  async listVersions(
    actor: SecurityActor,
    recordKind: RetentionRecordKind,
    query: PageQuery,
  ) {
    await this.access.requireReader(actor, FAMILY, ANY_KIND);
    const scope = { ...schoolScope(actor), record_kind: recordKind };
    return pageByField(
      query,
      'version',
      (id) =>
        this.prisma.security_retention_policies.findFirst({
          where: { ...scope, id },
        }),
      (after, orderBy, take) =>
        this.prisma.security_retention_policies.findMany({
          where: { ...scope, ...after },
          orderBy,
          take,
        }),
    );
  }

  /** What the readers use now, or the explicit not-available state. */
  async inForce(
    actor: SecurityActor,
    recordKind: RetentionRecordKind,
    retentionClass?: string,
  ) {
    await this.access.requireReader(actor, FAMILY, ANY_KIND);
    const policy = await latestRetentionPolicy(
      this.prisma,
      actor,
      recordKind,
      retentionClass,
    );
    return { available: policy !== null, policy };
  }
}
