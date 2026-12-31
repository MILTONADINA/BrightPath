import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  SubscriptionPolicyDraftDto,
  SubscriptionPolicyListQueryDto,
} from './dto/subscription-policy.dto';

const conflict = (code: string, message: string) =>
  new ConflictException({ code, message });

/**
 * Feature 93: append-only subscription policy versions. One operator drafts, a
 * second publishes; a published version ends only by being superseded.
 */
@Injectable()
export class SubscriptionPolicyService {
  private readonly logger = new Logger('subscription.policy');

  constructor(private readonly prisma: PrismaService) {}

  async draft(actorId: string, dto: SubscriptionPolicyDraftDto) {
    const { intent_id, tenant_id, ...payload } = dto;
    const prior = await this.prisma.subscription_policy_drafts.findUnique({
      where: { intent_id },
    });
    if (prior) {
      if (
        prior.drafted_by !== actorId ||
        prior.tenant_id !== (tenant_id ?? null) ||
        JSON.stringify(policyTerms(prior)) !==
          JSON.stringify(policyTerms(payload))
      ) {
        throw conflict('LIFECYCLE.INTENT.CONFLICT', 'intent_id already used');
      }
      return prior;
    }
    if (tenant_id) {
      const tenant = await this.prisma.tenants.findUnique({
        where: { id: tenant_id },
        select: { id: true },
      });
      if (!tenant) throw new NotFoundException('Record not found');
    }
    return this.prisma.subscription_policy_drafts.create({
      data: {
        intent_id,
        tenant_id: tenant_id ?? null,
        drafted_by: actorId,
        ...policyTerms(payload),
      },
    });
  }

  async publish(actorId: string, draftId: string) {
    const row = await this.prisma.$transaction(
      async (tx) => {
        const draft = await tx.subscription_policy_drafts.findUnique({
          where: { id: draftId },
        });
        if (!draft) throw new NotFoundException('Record not found');
        if (draft.published_at) {
          throw conflict('SAAS.POLICY.ALREADY_PUBLISHED', 'Already published');
        }
        if (draft.drafted_by === actorId) {
          throw conflict(
            'SAAS.POLICY.APPROVAL_CONFLICT',
            'A second operator must publish the draft',
          );
        }
        const latest = await tx.subscription_policies.findFirst({
          where: { tenant_id: draft.tenant_id },
          orderBy: { policy_version: 'desc' },
        });
        const effectiveAt = draft.effective_at;
        if (latest && effectiveAt <= latest.effective_at) {
          throw new BadRequestException(
            'effective_at must be after the latest version',
          );
        }
        const policy = await tx.subscription_policies.create({
          data: {
            ...policyTerms(draft),
            tenant_id: draft.tenant_id,
            policy_version: (latest?.policy_version ?? 0) + 1,
            supersedes: latest?.id ?? null,
            approved_by: actorId,
          },
        });
        const marked = await tx.subscription_policy_drafts.updateMany({
          where: { id: draftId, published_at: null },
          data: {
            published_at: new Date(),
            published_by: actorId,
            published_policy_id: policy.id,
          },
        });
        if (marked.count !== 1) {
          throw conflict('SAAS.POLICY.ALREADY_PUBLISHED', 'Already published');
        }
        return policy;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    this.logger.log(`published id=${row.id} actor=${actorId}`);
    return row;
  }

  async drafts(query: SubscriptionPolicyListQueryDto) {
    const limit = Math.min(query.limit ?? 25, 100);
    const rows = await this.prisma.subscription_policy_drafts.findMany({
      where: query.cursor ? { id: { gt: query.cursor } } : {},
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    return page(rows, limit);
  }

  async versions(query: SubscriptionPolicyListQueryDto) {
    const limit = Math.min(query.limit ?? 25, 100);
    const rows = await this.prisma.subscription_policies.findMany({
      where: query.cursor ? { id: { gt: query.cursor } } : {},
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    return page(rows, limit);
  }
}

function page<T extends { id: string }>(rows: T[], limit: number) {
  const items = rows.slice(0, limit);
  return {
    items,
    next_cursor: rows.length > limit ? items[items.length - 1].id : null,
  };
}

/** The terms a draft carries and the published version copies. */
function policyTerms(row: {
  grace_period_hours?: number | null;
  notice_hours?: number | null;
  appeal_window_hours?: number | null;
  skew_tolerance_seconds: number;
  outage_rule?: string | null;
  allows_immediate_cancel?: boolean;
  minimum_rights: unknown;
  effective_at: Date | string;
  reason: string;
}) {
  return {
    grace_period_hours: row.grace_period_hours ?? null,
    notice_hours: row.notice_hours ?? null,
    appeal_window_hours: row.appeal_window_hours ?? null,
    skew_tolerance_seconds: row.skew_tolerance_seconds,
    outage_rule: row.outage_rule ?? null,
    allows_immediate_cancel: row.allows_immediate_cancel ?? false,
    minimum_rights: row.minimum_rights as string[],
    effective_at: new Date(row.effective_at),
    reason: row.reason,
  };
}
