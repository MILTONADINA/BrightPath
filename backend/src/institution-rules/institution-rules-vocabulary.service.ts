import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { InstitutionRulesListQueryDto } from './dto/institution-rules-common.dto';
import type { InstitutionRulesVocabularyVersionDto } from './dto/institution-rules-tvet.dto';
import type {
  InstitutionRulesVocabularyPageDto,
  InstitutionRulesVocabularyVersionResponseDto,
} from './dto/institution-rules-responses.dto';
import { toVocabularyResponse } from './institution-rules-mappers.helper';
import {
  appendVersion,
  boundedLimit,
  idCursor,
  InstitutionRulesContext,
  keysetPage,
  rulesIntentDigest,
  versionCursor,
} from './institution-rules-scope.helper';
import { assertVocabulary } from './institution-rules-shapes.helper';

/**
 * FR-006 (BP-BLUEPRINT-0498-001): competency vocabularies are versioned per
 * accreditor. Each accreditor keeps its own exact, immutable versions; a
 * retired competency is a new version with status `retired` (old assessments
 * keep the version they were recorded under). Nothing maps one accreditor's
 * terms onto another's, and there is no universal pass label here.
 */
@Injectable()
export class InstitutionRulesVocabularyService {
  constructor(private readonly prisma: PrismaService) {}

  async appendVersion(
    ctx: InstitutionRulesContext,
    accreditorId: string,
    dto: InstitutionRulesVocabularyVersionDto,
  ): Promise<InstitutionRulesVocabularyVersionResponseDto> {
    const competencies = dto.competencies.map((c) => ({
      code: c.code.trim(),
      title: c.title.trim(),
      status: c.status,
    }));
    const resultTerms = dto.result_terms.map((t) => ({
      term: t.term.trim(),
      label: t.label.trim(),
    }));
    assertVocabulary(competencies, resultTerms);
    const digest = rulesIntentDigest('tvet.accreditor_vocabulary.version', {
      organization_id: ctx.organizationId,
      accreditor_id: accreditorId,
      base_version_no: dto.base_version_no,
      accreditor_name: dto.accreditor_name.trim(),
      source_document_ref: dto.source_document_ref.trim(),
      competencies,
      result_terms: resultTerms,
    });
    const scope = {
      tenant_id: ctx.tenantId,
      organization_id: ctx.organizationId,
    };
    const { row, replayed } = await appendVersion(this.prisma, ctx, {
      baseVersionNo: dto.base_version_no,
      digest,
      findIntent: (db) =>
        db.accreditor_vocabulary_versions.findFirst({
          where: { ...scope, intent_id: dto.intent_id },
        }),
      findLatest: (db) =>
        db.accreditor_vocabulary_versions.findFirst({
          where: { ...scope, accreditor_id: accreditorId },
          orderBy: { version_no: 'desc' },
          select: { id: true, version_no: true },
        }),
      create: (tx, versionNo, supersedesId) =>
        tx.accreditor_vocabulary_versions.create({
          data: {
            ...scope,
            accreditor_id: accreditorId,
            version_no: versionNo,
            supersedes_id: supersedesId,
            accreditor_name: dto.accreditor_name.trim(),
            source_document_ref: dto.source_document_ref.trim(),
            competencies: competencies as Prisma.InputJsonValue,
            result_terms: resultTerms as Prisma.InputJsonValue,
            intent_id: dto.intent_id,
            intent_digest: digest,
            created_by: ctx.userId,
          },
        }),
      audit: {
        action: 'accreditor_vocabulary.version.appended',
        resourceType: 'accreditor_vocabulary_versions',
      },
    });
    return toVocabularyResponse(row, replayed);
  }

  /** One accreditor's versions, newest first; an unknown accreditor is 404. */
  async listForAccreditor(
    ctx: InstitutionRulesContext,
    accreditorId: string,
    query: InstitutionRulesListQueryDto,
  ): Promise<InstitutionRulesVocabularyPageDto> {
    const limit = boundedLimit(query.limit);
    const before = versionCursor(query.cursor);
    const rows = await this.prisma.accreditor_vocabulary_versions.findMany({
      where: {
        tenant_id: ctx.tenantId,
        organization_id: ctx.organizationId,
        accreditor_id: accreditorId,
        ...(before === undefined ? {} : { version_no: { lt: before } }),
      },
      orderBy: { version_no: 'desc' },
      take: limit + 1,
    });
    if (rows.length === 0 && before === undefined) {
      throw new NotFoundException('Accreditor not found');
    }
    const page = keysetPage(rows, limit, (row) => String(row.version_no));
    return {
      items: page.items.map((row) => toVocabularyResponse(row)),
      next_cursor: page.next_cursor,
    };
  }

  /** Every vocabulary version at the leaf, for the selector (no default). */
  async listAll(
    ctx: InstitutionRulesContext,
    query: InstitutionRulesListQueryDto,
  ): Promise<InstitutionRulesVocabularyPageDto> {
    const limit = boundedLimit(query.limit);
    const after = idCursor(query.cursor);
    const rows = await this.prisma.accreditor_vocabulary_versions.findMany({
      where: {
        tenant_id: ctx.tenantId,
        organization_id: ctx.organizationId,
        ...(after === undefined ? {} : { id: { gt: after } }),
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    const page = keysetPage(rows, limit, (row) => row.id);
    return {
      items: page.items.map((row) => toVocabularyResponse(row)),
      next_cursor: page.next_cursor,
    };
  }
}
