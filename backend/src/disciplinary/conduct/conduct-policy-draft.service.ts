import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { writeAuditWithFact } from '../../audit/integrity/audit-legacy-with-fact.helper';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateConductPolicyVersionDto } from '../dto/conduct-appeal.dto';
import {
  conflict,
  denied,
  notFound,
  otherContent,
  same,
} from './conduct-assignment-decide.helper';
import { conductDigest } from './conduct-assignment-record.helper';
import { writeProven } from './conduct-assignment-write.helper';
import type { ConductActor } from './conduct-live-approver.helper';
import type {
  ConductPolicyDraftListQueryDto,
  PublishConductPolicyDraftDto,
} from './conduct-policy-draft.dto';
import { requireLivePolicyPublisher } from './conduct-policy-publisher.helper';
import { toPolicyView } from './conduct-policy-version.service';

type Tx = Prisma.TransactionClient;

const audit = (
  tx: Tx,
  actor: ConductActor,
  school: string,
  act: 'drafted' | 'published',
  id: string,
) =>
  writeAuditWithFact(tx, {
    data: {
      tenant_id: actor.tenantId,
      school_id: school,
      user_id: actor.principalId,
      action: `conduct.policy.${act}`,
      resource_type: 'conduct_policy_draft',
      resource_id: id,
      status: 'success',
    },
  });

/**
 * Feature 60 FR-025 / FR-027: one grant holder drafts a conduct policy and
 * another publishes the newest draft as read. A draft is never edited.
 */
@Injectable()
export class ConductPolicyDraftService {
  constructor(private readonly prisma: PrismaService) {}

  draft(actor: ConductActor, dto: CreateConductPolicyVersionDto) {
    const school = dto.organization_id.toLowerCase();
    const digest = conductDigest(actor, school, 'draft', null, dto);
    return writeProven(this.prisma, async (tx) => {
      await requireLivePolicyPublisher(tx, actor, school);
      const prior = await tx.conduct_policy_drafts.findFirst({
        where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
      });
      if (prior) {
        if (prior.request_digest !== digest) otherContent();
        return { id: prior.id, version: 1 };
      }
      const row = await tx.conduct_policy_drafts.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: school,
          jurisdiction: dto.jurisdiction,
          effective_from: new Date(dto.effective_from),
          effective_until: dto.effective_until
            ? new Date(dto.effective_until)
            : null,
          appeal_window_days: dto.appeal_window_days ?? null,
          proof_standard: dto.proof_standard ?? null,
          aggregate_min_cell_size: dto.aggregate_min_cell_size ?? null,
          allowed_outcome_types: dto.allowed_outcome_types ?? [],
          drafted_by: actor.principalId,
          drafted_at: new Date(),
          version: 1,
          intent_id: dto.intent_id,
          request_digest: digest,
        },
        select: { id: true, version: true },
      });
      await audit(tx, actor, school, 'drafted', row.id);
      return { id: row.id, version: row.version };
    });
  }

  publish(actor: ConductActor, dto: PublishConductPolicyDraftDto) {
    const school = dto.organization_id.toLowerCase();
    const digest = conductDigest(actor, school, 'publish', null, dto);
    const where = { tenant_id: actor.tenantId, organization_id: school };
    return writeProven(this.prisma, async (tx) => {
      await requireLivePolicyPublisher(tx, actor, school);
      const row = await tx.conduct_policy_drafts.findFirst({
        where: { ...where, id: dto.draft_id },
      });
      if (!row) return notFound();
      if (row.publish_intent_id === dto.intent_id) {
        if (row.publish_digest !== digest) otherContent();
        return this.version(tx, actor.tenantId, row.id);
      }
      if (same(actor.principalId, row.drafted_by)) denied();
      if (row.version !== dto.expected_version || row.published_at) conflict();
      const newest = await tx.conduct_policy_drafts.findFirst({
        where,
        orderBy: [{ drafted_at: 'desc' }, { id: 'desc' }],
        select: { id: true },
      });
      if (newest?.id !== row.id) conflict('CONDUCT.DRAFT.SUPERSEDED');
      const claimed = await tx.conduct_policy_drafts.updateMany({
        where: { ...where, id: row.id, version: row.version },
        data: {
          published_by: actor.principalId,
          published_at: new Date(),
          publish_intent_id: dto.intent_id,
          publish_digest: digest,
          version: { increment: 1 },
        },
      });
      if (claimed.count !== 1) conflict();
      await tx.conduct_policy_versions.create({
        data: {
          id: row.id,
          ...where,
          jurisdiction: row.jurisdiction,
          effective_from: row.effective_from,
          effective_until: row.effective_until,
          appeal_window_days: row.appeal_window_days,
          proof_standard: row.proof_standard,
          aggregate_min_cell_size: row.aggregate_min_cell_size,
          allowed_outcome_types: row.allowed_outcome_types,
          created_by: row.drafted_by,
        },
      });
      await audit(tx, actor, school, 'published', row.id);
      return this.version(tx, actor.tenantId, row.id);
    });
  }

  /** The school's drafts, newest first; only the newest can be published. */
  async list(actor: ConductActor, query: ConductPolicyDraftListQueryDto) {
    const where = {
      tenant_id: actor.tenantId,
      organization_id: query.organization_id,
    };
    const orderBy = [{ drafted_at: 'desc' as const }, { id: 'desc' as const }];
    const take = query.limit ?? 50;
    const [newest, rows] = await Promise.all([
      this.prisma.conduct_policy_drafts.findFirst({
        where,
        orderBy,
        select: { id: true },
      }),
      this.prisma.conduct_policy_drafts.findMany({
        where,
        orderBy,
        take: take + 1,
        ...(query.after ? { cursor: { id: query.after }, skip: 1 } : {}),
      }),
    ]);
    const page = rows.slice(0, take);
    return {
      pagination: 'LIVE_KEYSET' as const,
      data: page.map((row) => ({
        id: row.id,
        version: row.version,
        jurisdiction: row.jurisdiction,
        effective_from: row.effective_from,
        effective_until: row.effective_until,
        appeal_window_days: row.appeal_window_days,
        proof_standard: row.proof_standard,
        aggregate_min_cell_size: row.aggregate_min_cell_size,
        allowed_outcome_types: row.allowed_outcome_types,
        drafted_at: row.drafted_at,
        published: Boolean(row.published_at),
        may_publish:
          newest?.id === row.id &&
          !row.published_at &&
          !same(actor.principalId, row.drafted_by),
      })),
      nextCursor: rows.length > take ? page[page.length - 1].id : null,
    };
  }

  private async version(tx: Tx, tenantId: string, id: string) {
    const row = await tx.conduct_policy_versions.findFirst({
      where: { id, tenant_id: tenantId },
    });
    return row ? toPolicyView(row) : notFound();
  }
}
