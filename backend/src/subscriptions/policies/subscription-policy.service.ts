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
import {
  createDraft,
  findDraft,
  listDrafts,
  markPublished,
  page,
  policyTerms,
} from './subscription-policy-drafts.helper';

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
    const prior = await findDraft(this.prisma, { intent_id });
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
    return createDraft(this.prisma, tenant_id ?? null, {
      intent_id,
      drafted_by: actorId,
      ...policyTerms(payload),
    });
  }

  async publish(actorId: string, draftId: string) {
    const row = await this.prisma.$transaction(
      async (tx) => {
        const draft = await findDraft(tx, { id: draftId });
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
        const marked = await markPublished(tx, draft, {
          published_at: new Date(),
          published_by: actorId,
          published_policy_id: policy.id,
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
    const rows = await listDrafts(this.prisma, query.cursor, limit + 1);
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
