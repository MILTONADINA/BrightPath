/** One named person drafts; another publishes. The J160 flow, four tables. */
import { Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { InstitutionRulesListQueryDto } from '../../institution-rules/dto/institution-rules-common.dto';
import type {
  InstitutionRulesDraftOutcomeDto,
  InstitutionRulesDraftPageDto,
  InstitutionRulesDraftResponseDto,
} from '../../institution-rules/dto/institution-rules-drafts.dto';
import {
  actOnDraft,
  type ActingContext,
} from '../../institution-rules/institution-rules-draft-act.helper';
import {
  endDraft,
  publishDraft,
  type DraftFlow,
} from '../../institution-rules/institution-rules-draft-flow.helper';
import { presentDraft } from '../../institution-rules/institution-rules-drafts.present';
import { pendingDrafts } from '../../institution-rules/institution-rules-drafts.query';
import {
  auditInstitutionRule,
  boundedLimit,
  idCursor,
  rulesIntentDigest,
  type InstitutionRulesContext,
  keysetPage,
} from '../../institution-rules/institution-rules-scope.helper';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  UniversityRecordDraftDto,
  UniversityRecordEndingDto,
  UniversityRecordPublicationDto,
} from './dto/university-records.dto';
import { recordAuthority, type RecordRequest } from './records.authority';
import { RECORD_RESOLVERS } from './records.content.helper';
import { recordSubjectId, type RecordFamily } from './records.families';
import { RECORD_TABLES } from './records.tables';

const scopeOf = (ctx: InstitutionRulesContext) => ({
  tenant_id: ctx.tenantId,
  organization_id: ctx.organizationId,
});

@Injectable()
export class UniversityRecordDraftsService {
  constructor(private readonly prisma: PrismaService) {}

  private flow(request: RecordRequest, family: RecordFamily): DraftFlow {
    const versions = RECORD_TABLES[family];
    return {
      family,
      versions,
      capability: recordAuthority(this.prisma, request, family),
      audit: (tx, ctx, event, id, changes, resource) =>
        auditInstitutionRule(
          tx,
          ctx,
          `university.${family}.${event}`,
          resource === 'version' ? versions.resourceType : 'tvet_rule_drafts',
          id,
          changes,
        ),
      // The subject, the own-case rule and the live conflict, read again.
      recheck: async (tx, ctx, draft) => {
        await RECORD_RESOLVERS[family](tx, ctx, draft.content as object);
      },
    };
  }

  draft(
    ctx: ActingContext,
    request: RecordRequest,
    dto: UniversityRecordDraftDto,
  ): Promise<InstitutionRulesDraftResponseDto> {
    const { intent_id, organization_id: _school, family, ...sent } = dto;
    return actOnDraft(this.prisma, ctx, {
      capability: recordAuthority(this.prisma, request, family),
      act: 'draft',
      intentId: intent_id,
      payload: { family, ...sent },
      replay: async (tx, draftId) => {
        const row = await tx.tvet_rule_drafts.findFirst({
          where: { ...scopeOf(ctx), id: draftId },
        });
        if (!row) throw new NotFoundException('Not found');
        return presentDraft(row, ctx, true);
      },
      run: async (tx, refusable) => {
        const { subjectId, resolved, base } = await refusable(async () => {
          const found = await RECORD_RESOLVERS[family](tx, ctx, sent);
          const subject = recordSubjectId(
            ctx.organizationId,
            family,
            found.subjectParts,
          );
          const latest = await RECORD_TABLES[family].findLatest(
            tx,
            scopeOf(ctx),
            subject,
          );
          return {
            subjectId: subject,
            resolved: found,
            base: latest?.version_no ?? 0,
          };
        });
        const id = randomUUID();
        const row = await tx.tvet_rule_drafts.create({
          data: {
            ...scopeOf(ctx),
            id,
            family,
            subject_id: subjectId,
            base_version_no: base,
            subject_name: resolved.subjectName,
            source_document_ref: dto.source_document_ref,
            source_document_date: new Date(
              `${dto.source_document_date}T00:00:00.000Z`,
            ),
            content: resolved.content,
            draft_digest: rulesIntentDigest(`university.${family}.draft`, {
              draft_id: id,
              ...scopeOf(ctx),
              source_document_ref: dto.source_document_ref,
              source_document_date: dto.source_document_date,
              content: resolved.content,
            }),
            author_id: ctx.userId,
          },
        });
        await auditInstitutionRule(
          tx,
          ctx,
          `university.${family}.drafted`,
          'tvet_rule_drafts',
          id,
          { base_version_no: base },
        );
        return { draftId: id, result: presentDraft(row, ctx, true) };
      },
    });
  }

  publish(
    ctx: ActingContext,
    request: RecordRequest,
    draftId: string,
    dto: UniversityRecordPublicationDto,
  ): Promise<InstitutionRulesDraftOutcomeDto> {
    const flow = this.flow(request, dto.family);
    return publishDraft(this.prisma, ctx, flow, draftId, dto);
  }

  end(
    ctx: ActingContext,
    request: RecordRequest,
    draftId: string,
    dto: UniversityRecordEndingDto,
  ): Promise<InstitutionRulesDraftOutcomeDto> {
    const flow = this.flow(request, dto.family);
    return endDraft(this.prisma, ctx, flow, draftId, dto);
  }

  async pending(
    ctx: InstitutionRulesContext,
    family: RecordFamily,
    query: InstitutionRulesListQueryDto,
  ): Promise<InstitutionRulesDraftPageDto> {
    const limit = boundedLimit(query.limit);
    const rows = await pendingDrafts(
      this.prisma,
      ctx,
      family,
      idCursor(query.cursor),
      limit + 1,
    );
    const page = keysetPage(rows, limit, (row) => row.id);
    return {
      items: page.items.map((row) =>
        presentDraft(
          row,
          ctx,
          !row.superseded && row.latest_version_no === row.base_version_no,
        ),
      ),
      next_cursor: page.next_cursor,
      pagination: 'LIVE_KEYSET',
    };
  }
}
