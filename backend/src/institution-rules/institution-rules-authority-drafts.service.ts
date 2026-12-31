/**
 * J160-AUTHORITY-DATA (INV-AUTHZ-600): a version is drafted by one person and
 * published by another. The draft is never changed; publication writes the
 * version with the draft's id as its intent and the drafter as its author.
 */
import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import type {
  InstitutionRulesAuthorityDraftPageDto,
  InstitutionRulesAuthorityDraftResponseDto,
} from './dto/institution-rules-authority-drafts.dto';
import type { InstitutionRulesListQueryDto } from './dto/institution-rules-common.dto';
import {
  AUTHORITY_VERSIONS,
  type AuthorityFamily,
  type DraftInput,
  type StoredDraft,
} from './institution-rules-authority-drafts.families';
import { presentAuthorityDraft as present } from './institution-rules-authority-drafts.present';
import { pendingAuthorityDrafts } from './institution-rules-authority-drafts.query';
import {
  appendVersion,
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
export class InstitutionRulesAuthorityDraftsService {
  private readonly logger = new Logger('InstitutionRulesAuthorityDrafts');

  constructor(private readonly prisma: PrismaService) {}

  async draft(
    ctx: InstitutionRulesContext,
    family: AuthorityFamily,
    subjectId: string,
    input: DraftInput,
  ): Promise<InstitutionRulesAuthorityDraftResponseDto> {
    const digest = rulesIntentDigest(`tvet.${family}.draft`, {
      organization_id: ctx.organizationId,
      subject_id: subjectId,
      ...input,
    });
    const where = { ...scopeOf(ctx), id: input.intentId };
    const prior = await this.prisma.tvet_authority_version_drafts.findFirst({
      where,
    });
    if (!prior) {
      const latest = await AUTHORITY_VERSIONS[family].findLatest(
        this.prisma,
        scopeOf(ctx),
        subjectId,
      );
      const current = latest?.version_no ?? 0;
      if (current !== input.baseVersionNo) versionConflict(current);
      await this.insert(ctx, family, subjectId, input, digest);
    } else if (prior.draft_digest !== digest) {
      this.intentConflict();
    }
    const row = await this.prisma.tvet_authority_version_drafts.findFirst({
      where,
    });
    if (!row) throw new NotFoundException('Not found');
    return present(row, ctx, row.base_version_no);
  }

  private async insert(
    ctx: InstitutionRulesContext,
    family: AuthorityFamily,
    subjectId: string,
    input: DraftInput,
    digest: string,
  ): Promise<void> {
    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.tvet_authority_version_drafts.create({
          data: {
            ...scopeOf(ctx),
            id: input.intentId,
            family,
            subject_id: subjectId,
            base_version_no: input.baseVersionNo,
            subject_name: input.subjectName,
            source_document_ref: input.sourceDocumentRef,
            source_document_date: new Date(
              `${input.sourceDocumentDate}T00:00:00.000Z`,
            ),
            content: input.content,
            draft_digest: digest,
            author_id: ctx.userId,
          },
        });
        await auditInstitutionRule(
          tx,
          ctx,
          `${family}.version.drafted`,
          'tvet_authority_version_drafts',
          input.intentId,
          { base_version_no: input.baseVersionNo },
        );
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      )
        this.intentConflict();
      throw error;
    }
  }

  /** Drafts of the school not yet published, oldest id first. */
  async pending(
    ctx: InstitutionRulesContext,
    family: AuthorityFamily,
    query: InstitutionRulesListQueryDto,
  ): Promise<InstitutionRulesAuthorityDraftPageDto> {
    const limit = boundedLimit(query.limit);
    const rows = await pendingAuthorityDrafts(
      this.prisma,
      ctx,
      family,
      idCursor(query.cursor),
      limit + 1,
    );
    const page = keysetPage(rows, limit, (row) => row.id);
    return {
      items: page.items.map((row) => present(row, ctx, row.latest_version_no)),
      next_cursor: page.next_cursor,
      pagination: 'LIVE_KEYSET',
    };
  }

  async publish(
    ctx: InstitutionRulesContext,
    family: AuthorityFamily,
    draftId: string,
    reviewedDigest: string,
  ): Promise<{ version_id: string; version_no: number; replayed: boolean }> {
    const draft = await this.prisma.tvet_authority_version_drafts.findFirst({
      where: { ...scopeOf(ctx), id: draftId, family },
    });
    if (!draft) throw new NotFoundException('Not found');
    if (draft.author_id === ctx.userId) {
      this.logger.warn('authority draft publication denied: author');
      throw new ForbiddenException({
        code: ErrorCode.OPERATION_NOT_PERMITTED,
        message: 'A second person has to publish this draft',
      });
    }
    if (draft.draft_digest !== reviewedDigest) {
      throw new DomainException(
        ErrorCode.INSTITUTION_RULE_VERSION_CONFLICT,
        'This is not the draft that was reviewed',
      );
    }
    const versions = AUTHORITY_VERSIONS[family];
    const scope = scopeOf(ctx);
    const source: StoredDraft = draft;
    const { row, replayed } = await appendVersion(this.prisma, ctx, {
      baseVersionNo: draft.base_version_no,
      digest: draft.draft_digest,
      findIntent: (db) => versions.findIntent(db, scope, draft.id),
      findLatest: (db) => versions.findLatest(db, scope, draft.subject_id),
      create: (tx, versionNo, supersedesId) =>
        versions.create(tx, scope, source, versionNo, supersedesId),
      audit: { action: versions.action, resourceType: versions.resourceType },
    });
    return { version_id: row.id, version_no: row.version_no, replayed };
  }

  private intentConflict(): never {
    throw new DomainException(
      ErrorCode.INSTITUTION_RULE_INTENT_CONFLICT,
      'This intent was already used for a different request',
    );
  }
}
