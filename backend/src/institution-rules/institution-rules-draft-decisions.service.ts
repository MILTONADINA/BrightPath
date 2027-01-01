/** J160: the second person publishes or rejects; the author may withdraw. */
import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import type {
  InstitutionRulesDraftEndingDto,
  InstitutionRulesDraftOutcomeDto,
  InstitutionRulesDraftPublicationDto,
} from './dto/institution-rules-drafts.dto';
import {
  actOnDraft,
  type ActingContext,
} from './institution-rules-draft-act.helper';
import {
  decidableDraft,
  storedOutcome,
} from './institution-rules-draft-decisions.helper';
import {
  VERSION_CAPABILITY,
  VERSION_TABLES,
  type DraftFamily,
} from './institution-rules-drafts.families';
import { certificationReferences } from './institution-rules-drafts.inputs';
import { auditInstitutionRule } from './institution-rules-scope.helper';

const logger = new Logger('InstitutionRulesDraftDecisions');

function refuse(message: string): never {
  logger.warn('rule draft decision denied: author rule');
  throw new ForbiddenException({
    code: ErrorCode.OPERATION_NOT_PERMITTED,
    message,
  });
}

@Injectable()
export class InstitutionRulesDraftDecisionsService {
  constructor(private readonly prisma: PrismaService) {}

  publish(
    ctx: ActingContext,
    family: DraftFamily,
    draftId: string,
    dto: InstitutionRulesDraftPublicationDto,
  ): Promise<InstitutionRulesDraftOutcomeDto> {
    const versions = VERSION_TABLES[family];
    return actOnDraft(this.prisma, ctx, {
      capability: VERSION_CAPABILITY[family],
      act: 'publish',
      intentId: dto.intent_id,
      payload: { family, draft_id: draftId, draft_digest: dto.draft_digest },
      replay: (tx, id) => storedOutcome(tx, ctx, family, id),
      run: async (tx, refusable) => {
        const { draft, latestId } = await refusable(async () => {
          const found = await decidableDraft(tx, ctx, family, draftId);
          if (found.draft.author_id === ctx.userId)
            refuse('A second person has to publish this draft');
          found.assertReviewed(dto.draft_digest);
          found.assertCurrent();
          if (family === 'certification_rule')
            await certificationReferences(
              tx,
              ctx,
              found.draft.subject_id,
              found.draft.content as Prisma.InputJsonObject,
            );
          return found;
        });
        const version = await versions.create(
          tx,
          { tenant_id: ctx.tenantId, organization_id: ctx.organizationId },
          draft,
          draft.base_version_no + 1,
          latestId,
        );
        await auditInstitutionRule(
          tx,
          ctx,
          versions.action,
          versions.resourceType,
          version.id,
          { version_no: version.version_no, supersedes_id: latestId },
        );
        return {
          draftId,
          result: {
            draft_id: draftId,
            outcome: 'published' as const,
            version_id: version.id,
            version_no: version.version_no,
            organization_id: ctx.organizationId,
            acted_by: ctx.userId,
            replayed: false,
          },
        };
      },
    });
  }

  end(
    ctx: ActingContext,
    family: DraftFamily,
    draftId: string,
    dto: InstitutionRulesDraftEndingDto,
  ): Promise<InstitutionRulesDraftOutcomeDto> {
    const rejecting = dto.outcome === 'rejected';
    return actOnDraft(this.prisma, ctx, {
      capability: VERSION_CAPABILITY[family],
      act: rejecting ? 'reject' : 'withdraw',
      intentId: dto.intent_id,
      payload: {
        family,
        draft_id: draftId,
        draft_digest: dto.draft_digest,
        reason: dto.reason,
      },
      replay: (tx, id) => storedOutcome(tx, ctx, family, id),
      run: async (tx, refusable) => {
        await refusable(async () => {
          const found = await decidableDraft(tx, ctx, family, draftId);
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
        await auditInstitutionRule(
          tx,
          ctx,
          `${family}.draft.${dto.outcome}`,
          'tvet_rule_drafts',
          draftId,
          { reason: dto.reason },
        );
        return {
          draftId,
          result: {
            draft_id: draftId,
            outcome: dto.outcome,
            version_id: null,
            version_no: null,
            organization_id: ctx.organizationId,
            acted_by: ctx.userId,
            replayed: false,
          },
        };
      },
    });
  }
}
