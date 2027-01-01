/** J160: the second person publishes or rejects; the author may withdraw. */
import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type {
  InstitutionRulesDraftEndingDto,
  InstitutionRulesDraftOutcomeDto,
  InstitutionRulesDraftPublicationDto,
} from './dto/institution-rules-drafts.dto';
import type { ActingContext } from './institution-rules-draft-act.helper';
import {
  endDraft,
  publishDraft,
  type DraftFlow,
} from './institution-rules-draft-flow.helper';
import {
  VERSION_CAPABILITY,
  VERSION_TABLES,
  type DraftFamily,
} from './institution-rules-drafts.families';
import { certificationReferences } from './institution-rules-drafts.inputs';
import { auditInstitutionRule } from './institution-rules-scope.helper';

function flowOf(family: DraftFamily): DraftFlow {
  const versions = VERSION_TABLES[family];
  return {
    family,
    versions,
    capability: VERSION_CAPABILITY[family],
    audit: (tx, ctx, event, id, changes, resource) =>
      auditInstitutionRule(
        tx,
        ctx,
        resource === 'version' ? versions.action : `${family}.draft.${event}`,
        resource === 'version' ? versions.resourceType : 'tvet_rule_drafts',
        id,
        changes,
      ),
    recheck: async (tx, ctx, draft) => {
      if (family === 'certification_rule')
        await certificationReferences(
          tx,
          ctx,
          draft.subject_id,
          draft.content as Prisma.InputJsonObject,
        );
    },
  };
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
    return publishDraft(this.prisma, ctx, flowOf(family), draftId, dto);
  }

  end(
    ctx: ActingContext,
    family: DraftFamily,
    draftId: string,
    dto: InstitutionRulesDraftEndingDto,
  ): Promise<InstitutionRulesDraftOutcomeDto> {
    return endDraft(this.prisma, ctx, flowOf(family), draftId, dto);
  }
}
