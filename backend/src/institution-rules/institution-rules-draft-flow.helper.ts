/**
 * J160: the second person publishes or rejects; the author may withdraw. The
 * one flow of every two-person record: a caller names its draft family, its
 * version table, its live authority and its audit writer.
 */
import { ForbiddenException, Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import type {
  InstitutionRulesDraftEndingDto,
  InstitutionRulesDraftOutcomeDto,
  InstitutionRulesDraftPublicationDto,
} from './dto/institution-rules-drafts.dto';
import {
  actOnDraft,
  type ActingContext,
  type ActInput,
} from './institution-rules-draft-act.helper';
import {
  decidableDraft,
  storedOutcome,
  type DraftVersions,
} from './institution-rules-draft-decisions.helper';
import type {
  StoredDraft,
  VersionTable,
} from './institution-rules-drafts.families';

const logger = new Logger('InstitutionRulesDraftDecisions');

function refuse(message: string): never {
  logger.warn('rule draft decision denied: author rule');
  throw new ForbiddenException({
    code: ErrorCode.OPERATION_NOT_PERMITTED,
    message,
  });
}

export interface DraftFlow {
  family: string;
  capability: ActInput<unknown>['capability'];
  versions: DraftVersions & Pick<VersionTable, 'create'>;
  audit: (
    tx: Prisma.TransactionClient,
    ctx: ActingContext,
    action: string,
    resourceId: string,
    changes: Record<string, unknown>,
    resource: 'version' | 'draft',
  ) => Promise<void>;
  /** Anything the family checks again before the version is written. */
  recheck?: (
    tx: Prisma.TransactionClient,
    ctx: ActingContext,
    draft: StoredDraft,
  ) => Promise<void>;
}

const outcomeOf = (ctx: ActingContext, draftId: string) => ({
  draft_id: draftId,
  organization_id: ctx.organizationId,
  acted_by: ctx.userId,
  replayed: false,
});

export function publishDraft(
  prisma: PrismaService,
  ctx: ActingContext,
  flow: DraftFlow,
  draftId: string,
  dto: InstitutionRulesDraftPublicationDto,
): Promise<InstitutionRulesDraftOutcomeDto> {
  const { family, versions } = flow;
  return actOnDraft(prisma, ctx, {
    capability: flow.capability,
    act: 'publish',
    intentId: dto.intent_id,
    payload: { family, draft_id: draftId, draft_digest: dto.draft_digest },
    replay: (tx, id) => storedOutcome(tx, ctx, family, id, versions),
    run: async (tx, refusable) => {
      const { draft, latestId } = await refusable(async () => {
        const found = await decidableDraft(tx, ctx, family, draftId, versions);
        if (found.draft.author_id === ctx.userId)
          refuse('A second person has to publish this draft');
        found.assertReviewed(dto.draft_digest);
        found.assertCurrent();
        await flow.recheck?.(tx, ctx, found.draft);
        return found;
      });
      const version = await versions.create(
        tx,
        { tenant_id: ctx.tenantId, organization_id: ctx.organizationId },
        draft,
        draft.base_version_no + 1,
        latestId,
      );
      await flow.audit(
        tx,
        ctx,
        'appended',
        version.id,
        { version_no: version.version_no, supersedes_id: latestId },
        'version',
      );
      return {
        draftId,
        result: {
          ...outcomeOf(ctx, draftId),
          outcome: 'published' as const,
          version_id: version.id,
          version_no: version.version_no,
        },
      };
    },
  });
}

export function endDraft(
  prisma: PrismaService,
  ctx: ActingContext,
  flow: DraftFlow,
  draftId: string,
  dto: InstitutionRulesDraftEndingDto,
): Promise<InstitutionRulesDraftOutcomeDto> {
  const { family, versions } = flow;
  const rejecting = dto.outcome === 'rejected';
  return actOnDraft(prisma, ctx, {
    capability: flow.capability,
    act: rejecting ? 'reject' : 'withdraw',
    intentId: dto.intent_id,
    payload: {
      family,
      draft_id: draftId,
      draft_digest: dto.draft_digest,
      reason: dto.reason,
    },
    replay: (tx, id) => storedOutcome(tx, ctx, family, id, versions),
    run: async (tx, refusable) => {
      await refusable(async () => {
        const found = await decidableDraft(tx, ctx, family, draftId, versions);
        const own = found.draft.author_id === ctx.userId;
        if (rejecting && own) refuse('The author withdraws, not rejects');
        if (!rejecting && !own) refuse('Only the author withdraws a draft');
        found.assertReviewed(dto.draft_digest);
        // A draft that is out of date can still be withdrawn.
        if (rejecting) found.assertCurrent();
      });
      await tx.tvet_rule_draft_endings.create({
        data: {
          draft_id: draftId,
          tenant_id: ctx.tenantId,
          organization_id: ctx.organizationId,
          outcome: dto.outcome,
          reason: dto.reason,
          ended_by: ctx.userId,
        },
      });
      await flow.audit(
        tx,
        ctx,
        dto.outcome,
        draftId,
        { reason: dto.reason },
        'draft',
      );
      return {
        draftId,
        result: {
          ...outcomeOf(ctx, draftId),
          outcome: dto.outcome,
          version_id: null,
          version_no: null,
        },
      };
    },
  });
}
