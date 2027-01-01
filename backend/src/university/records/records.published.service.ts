/** The published records of a school: a paged list and withdrawal. */
import {
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  actOnDraft,
  type ActingContext,
} from '../../institution-rules/institution-rules-draft-act.helper';
import {
  auditInstitutionRule,
  boundedLimit,
  idCursor,
  keysetPage,
  type InstitutionRulesContext,
} from '../../institution-rules/institution-rules-scope.helper';
import type { InstitutionRulesListQueryDto } from '../../institution-rules/dto/institution-rules-common.dto';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  UniversityRecordPageDto,
  UniversityRecordWithdrawalDto,
  UniversityRecordWithdrawnDto,
} from './dto/university-records.dto';
import { recordAuthority, type RecordRequest } from './records.authority';
import type { RecordFamily } from './records.families';
import { RECORD_TABLES } from './records.tables';

const scopeOf = (ctx: InstitutionRulesContext) => ({
  tenant_id: ctx.tenantId,
  organization_id: ctx.organizationId,
});

@Injectable()
export class UniversityRecordsPublishedService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    ctx: InstitutionRulesContext,
    family: RecordFamily,
    query: InstitutionRulesListQueryDto,
  ): Promise<UniversityRecordPageDto> {
    const limit = boundedLimit(query.limit);
    const rows = await RECORD_TABLES[family].page(
      this.prisma,
      scopeOf(ctx),
      idCursor(query.cursor),
      limit + 1,
    );
    const page = keysetPage(rows, limit, (row) => row.id);
    const drafts = await this.prisma.tvet_rule_drafts.findMany({
      where: {
        ...scopeOf(ctx),
        family,
        id: { in: page.items.map((row) => row.draft_id) },
      },
      take: limit,
    });
    return {
      items: page.items.map((row) => {
        const draft = drafts.find((d) => d.id === row.draft_id);
        return {
          id: row.id,
          subject_name: draft?.subject_name ?? '',
          content: (draft?.content ?? {}) as Record<string, unknown>,
          source_document_ref: draft?.source_document_ref ?? '',
          withdrawn: row.withdrawn_at !== null,
        };
      }),
      next_cursor: page.next_cursor,
      pagination: 'LIVE_KEYSET',
    };
  }

  withdraw(
    ctx: ActingContext,
    request: RecordRequest,
    recordId: string,
    dto: UniversityRecordWithdrawalDto,
  ): Promise<UniversityRecordWithdrawnDto> {
    const { family, reason } = dto;
    const table = RECORD_TABLES[family];
    const answer = {
      record_id: recordId,
      organization_id: ctx.organizationId,
      withdrawn: true,
    };
    return actOnDraft(this.prisma, ctx, {
      capability: recordAuthority(this.prisma, request, family),
      act: 'withdraw',
      intentId: dto.intent_id,
      payload: { family, record_id: recordId, reason },
      replay: () => Promise.resolve(answer),
      run: async (tx, refusable) => {
        const row = await refusable(async () => {
          const found = await table.find(tx, scopeOf(ctx), recordId);
          if (!found) throw new NotFoundException('Not found');
          if (found.withdrawn_at)
            throw new UnprocessableEntityException({
              code: ErrorCode.VALIDATION_FAILED,
              message: 'This record is already withdrawn',
            });
          return found;
        });
        await table.withdraw(tx, scopeOf(ctx), row, {
          userId: ctx.userId,
          reason,
        });
        await auditInstitutionRule(
          tx,
          ctx,
          `university.${family}.withdrawn`,
          table.resourceType,
          recordId,
          { reason },
        );
        return { draftId: row.draft_id, result: answer };
      },
    });
  }
}
