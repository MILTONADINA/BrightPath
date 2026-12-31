import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  requireConnectorText,
  shownConnectorText,
} from '../../common/connector-text.helper';
import { PlatformOperatorActs } from '../../platform/platform-operator-acts';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  SubscriptionPolicyDraftDto,
  SubscriptionPolicyListQueryDto,
} from './dto/subscription-policy.dto';
import {
  createDraft,
  findDraft,
  recordPolicyFact,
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
const shownPolicy = <T extends { reason: unknown; minimum_rights: unknown }>(
  row: T,
): T => ({
  ...row,
  reason: shownConnectorText(row.reason),
  minimum_rights: shownConnectorText(row.minimum_rights),
});

@Injectable()
export class SubscriptionPolicyService {
  private readonly logger = new Logger('subscription.policy');

  constructor(
    private readonly prisma: PrismaService,
    private readonly acts: PlatformOperatorActs,
  ) {}

  async draft(actorId: string, dto: SubscriptionPolicyDraftDto) {
    const { intent_id, tenant_id, ...payload } = dto;
    requireConnectorText(payload.reason, payload.minimum_rights);
    const replay = async () => {
      const prior = await findDraft(this.prisma, { intent_id });
      if (!prior) return null;
      if (
        prior.drafted_by !== actorId ||
        prior.tenant_id !== (tenant_id ?? null) ||
        JSON.stringify(policyTerms(prior)) !==
          JSON.stringify(policyTerms(payload))
      ) {
        throw conflict('LIFECYCLE.INTENT.CONFLICT', 'intent_id already used');
      }
      return prior;
    };
    const prior = await replay();
    if (prior) return prior;
    if (tenant_id) {
      const tenant = await this.prisma.tenants.findUnique({
        where: { id: tenant_id },
        select: { id: true },
      });
      if (!tenant) throw new NotFoundException('Record not found');
    }
    try {
      return await this.prisma.$transaction(async (tx) => {
        await this.acts.recheck(
          tx,
          actorId,
          'platform.subscription_policy.draft',
        );
        const row = await createDraft(tx, tenant_id ?? null, {
          intent_id,
          drafted_by: actorId,
          ...policyTerms(payload),
        });
        await recordPolicyFact(tx, actorId, 'drafted', row.id);
        return row;
      });
    } catch (error) {
      // A concurrent repeat lost the unique race: answer it from the winner.
      if ((error as { code?: unknown }).code !== 'P2002') throw error;
      const winner = await replay();
      if (winner) return winner;
      throw error;
    }
  }

  /** Who drafted the item a publication approves. */
  async drafterOf(draftId: string): Promise<string> {
    const draft = await findDraft(this.prisma, { id: draftId });
    if (!draft) throw new NotFoundException('Record not found');
    return draft.drafted_by;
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
        await this.acts.recheck(
          tx,
          actorId,
          'platform.subscription_policy.publish',
          draft.drafted_by,
        );
        const latest = await tx.subscription_policies.findFirst({
          where: { tenant_id: draft.tenant_id },
          orderBy: { policy_version: 'desc' },
        });
        requireConnectorText(draft.reason, draft.minimum_rights);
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
        await recordPolicyFact(tx, actorId, 'published', draft.id);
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
    return page(rows.map(shownPolicy), limit);
  }

  async versions(query: SubscriptionPolicyListQueryDto) {
    const limit = Math.min(query.limit ?? 25, 100);
    const rows = await this.prisma.subscription_policies.findMany({
      where: query.cursor ? { id: { gt: query.cursor } } : {},
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    return page(rows.map(shownPolicy), limit);
  }

  /** The schools a draft may name (FR-017): id and name only. */
  async schoolOptions(query: SubscriptionPolicyListQueryDto) {
    const limit = Math.min(query.limit ?? 25, 100);
    const rows = await this.prisma.tenants.findMany({
      where: query.cursor ? { id: { gt: query.cursor } } : {},
      select: { id: true, name: true },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    return page(rows, limit);
  }
}
