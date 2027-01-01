/** J160: one person drafts. The draft is kept as sent and is never changed. */
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import type {
  InstitutionRulesDraftPageDto,
  InstitutionRulesDraftResponseDto,
  InstitutionRulesProgrammeChoicePageDto,
} from './dto/institution-rules-drafts.dto';
import type { InstitutionRulesListQueryDto } from './dto/institution-rules-common.dto';
import {
  actOnDraft,
  type ActingContext,
} from './institution-rules-draft-act.helper';
import {
  VERSION_CAPABILITY,
  VERSION_TABLES,
  type DraftFamily,
  type DraftInput,
} from './institution-rules-drafts.families';
import { certificationReferences } from './institution-rules-drafts.inputs';
import { presentDraft } from './institution-rules-drafts.present';
import { pendingDrafts } from './institution-rules-drafts.query';
import {
  auditInstitutionRule,
  boundedLimit,
  idCursor,
  InstitutionRulesContext,
  keysetPage,
  rulesIntentDigest,
  versionConflict,
} from './institution-rules-scope.helper';

const scopeOf = (ctx: InstitutionRulesContext) => ({
  tenant_id: ctx.tenantId,
  organization_id: ctx.organizationId,
});

@Injectable()
export class InstitutionRulesDraftsService {
  constructor(private readonly prisma: PrismaService) {}

  draft(
    ctx: ActingContext,
    family: DraftFamily,
    subjectId: string,
    input: DraftInput,
  ): Promise<InstitutionRulesDraftResponseDto> {
    const { intentId, ...sent } = input;
    return actOnDraft(this.prisma, ctx, {
      capability: VERSION_CAPABILITY[family],
      act: 'draft',
      intentId,
      payload: { family, subject_id: subjectId, ...sent },
      replay: async (tx, draftId) => {
        const row = await tx.tvet_rule_drafts.findFirst({
          where: { ...scopeOf(ctx), id: draftId },
        });
        if (!row) throw new NotFoundException('Not found');
        return presentDraft(row, ctx, true);
      },
      run: async (tx, refusable) => {
        const { subjectName, content } = await refusable(async () => {
          const named =
            family === 'certification_rule'
              ? await certificationReferences(tx, ctx, subjectId, input.content)
              : { subjectName: input.subjectName!, content: input.content };
          const latest = await VERSION_TABLES[family].findLatest(
            tx,
            scopeOf(ctx),
            subjectId,
          );
          const current = latest?.version_no ?? 0;
          if (current !== input.baseVersionNo) versionConflict(current);
          return named;
        });
        const id = randomUUID();
        const row = await tx.tvet_rule_drafts.create({
          data: {
            ...scopeOf(ctx),
            id,
            family,
            subject_id: subjectId,
            base_version_no: input.baseVersionNo,
            subject_name: subjectName,
            source_document_ref: input.sourceDocumentRef,
            source_document_date: new Date(
              `${input.sourceDocumentDate}T00:00:00.000Z`,
            ),
            content: content as Prisma.InputJsonObject,
            draft_digest: rulesIntentDigest(`tvet.${family}.draft`, {
              draft_id: id,
              ...scopeOf(ctx),
              ...sent,
              subjectName,
              content,
            }),
            author_id: ctx.userId,
          },
        });
        await auditInstitutionRule(
          tx,
          ctx,
          `${family}.version.drafted`,
          'tvet_rule_drafts',
          id,
          { base_version_no: input.baseVersionNo },
        );
        return { draftId: id, result: presentDraft(row, ctx, true) };
      },
    });
  }

  /** Drafts of the school awaiting a decision. */
  async pending(
    ctx: InstitutionRulesContext,
    family: DraftFamily,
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

  /** The school's programmes, for the certification rule form's list. */
  async programmes(
    ctx: InstitutionRulesContext,
    query: InstitutionRulesListQueryDto,
  ): Promise<InstitutionRulesProgrammeChoicePageDto> {
    const limit = boundedLimit(query.limit);
    const after = idCursor(query.cursor);
    const rows = await this.prisma.programs.findMany({
      where: { ...scopeOf(ctx), ...(after ? { id: { gt: after } } : {}) },
      select: { id: true, program_name: true },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    const page = keysetPage(rows, limit, (row) => row.id);
    return {
      items: page.items.map((row) => ({ id: row.id, name: row.program_name })),
      next_cursor: page.next_cursor,
      pagination: 'LIVE_KEYSET',
    };
  }
}
