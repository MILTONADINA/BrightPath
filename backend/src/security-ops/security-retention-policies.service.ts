import { Injectable } from '@nestjs/common';
import type { SecurityOperationsCapability } from '../common/capabilities/security-operations.capabilities';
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
import { latestRetentionPolicy } from './security-incident-evidence.helper';
import type { SecurityActor } from './security-operations.helper';
import {
  latestRetentionVersion,
  publishRetentionPolicy,
  type RetentionRecordKind,
} from './security-retention-publish.helper';

const FAMILY = 'security.retention_policy';

/** The capability that already governs each kind of record. */
const KIND_CAPABILITY: Record<
  RetentionRecordKind,
  SecurityOperationsCapability
> = {
  incident_evidence: 'security.incident.review',
  visitor_entry: 'security.visitor.record',
  round_observation: 'security.round.record',
};
const ANY_KIND = Object.values(KIND_CAPABILITY);

export interface RetentionPolicyDraftInput {
  intent_id: string;
  reason: string;
  record_kind: RetentionRecordKind;
  retention_class: string;
  period_days: number;
}

/** Feature 33 FR-030: the lifecycle of the retention policies. */
@Injectable()
export class SecurityRetentionPoliciesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: SecurityGovernanceAccess,
  ) {}

  async draft(
    actor: SecurityActor,
    input: RetentionPolicyDraftInput,
    secondFactor = false,
  ) {
    await this.access.requireCapability(
      actor,
      [KIND_CAPABILITY[input.record_kind]],
      secondFactor,
    );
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
    await this.access.requirePublisher(actor, FAMILY);
    return publishRetentionPolicy(
      this.prisma,
      actor,
      draftId,
      body,
      new Date(),
      (tx) => this.access.requirePublisher(actor, FAMILY, tx),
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
