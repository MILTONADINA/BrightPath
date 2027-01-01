import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import type { InstitutionRulesListQueryDto } from './dto/institution-rules-common.dto';
import type { InstitutionRulesCertificationVersionDto } from './dto/institution-rules-tvet.dto';
import type {
  InstitutionRulesCertificationPageDto,
  InstitutionRulesCertificationVersionResponseDto,
} from './dto/institution-rules-responses.dto';
import { toCertificationResponse } from './institution-rules-mappers.helper';
import { assertTvetProgrammeInLeaf } from './institution-rules-programme.helper';
import {
  appendVersion,
  boundedLimit,
  InstitutionRulesContext,
  keysetPage,
  rulesIntentDigest,
  versionCursor,
} from './institution-rules-scope.helper';
import {
  selectedRegulatorVersionId,
  selectedVocabulary,
} from './institution-rules-selection.helper';
import { assertCompositionRule } from './institution-rules-shapes.helper';

/**
 * FR-007 (BP-BLUEPRINT-0499-001): a programme's certification rule version
 * binds the exact regulator authority version, the exact accreditor
 * vocabulary version and a theory/practical composition rule as DATA. With no
 * selected authority the write answers 422 INSTITUTION.AUTHORITY.REQUIRED; no
 * regulator, exam body, threshold or composition is taken from code.
 */
@Injectable()
export class InstitutionRulesCertificationService {
  constructor(private readonly prisma: PrismaService) {}

  async appendVersion(
    ctx: InstitutionRulesContext,
    programmeId: string,
    dto: InstitutionRulesCertificationVersionDto,
  ): Promise<InstitutionRulesCertificationVersionResponseDto> {
    await assertTvetProgrammeInLeaf(this.prisma, ctx, programmeId);
    const regulatorVersionId = await selectedRegulatorVersionId(
      this.prisma,
      ctx,
      dto.regulator_authority_version_id,
    );
    const vocabulary = await selectedVocabulary(
      this.prisma,
      ctx,
      dto.accreditor_vocabulary_version_id,
    );
    if (!dto.composition_rule) {
      throw new DomainException(
        ErrorCode.INSTITUTION_RULE_INCOMPLETE,
        'The selected authority must supply the composition rule',
        { missing: ['composition_rule'] },
      );
    }
    const composition = assertCompositionRule(
      JSON.parse(JSON.stringify(dto.composition_rule)) as unknown,
      vocabulary.result_terms,
    );
    const digest = rulesIntentDigest('tvet.certification_rule.version', {
      organization_id: ctx.organizationId,
      programme_id: programmeId,
      base_version_no: dto.base_version_no,
      regulator_authority_version_id: regulatorVersionId,
      accreditor_vocabulary_version_id: vocabulary.id,
      composition_rule: composition,
      source_document_ref: dto.source_document_ref.trim(),
    });
    const scope = {
      tenant_id: ctx.tenantId,
      organization_id: ctx.organizationId,
    };
    const { row, replayed } = await appendVersion(this.prisma, ctx, {
      ruleDuty: 'tvet.certification_rule.version',
      baseVersionNo: dto.base_version_no,
      digest,
      findIntent: (db) =>
        db.certification_rule_versions.findFirst({
          where: { ...scope, intent_id: dto.intent_id },
        }),
      findLatest: (db) =>
        db.certification_rule_versions.findFirst({
          where: { ...scope, programme_id: programmeId },
          orderBy: { version_no: 'desc' },
          select: { id: true, version_no: true },
        }),
      create: (tx, versionNo, supersedesId) =>
        tx.certification_rule_versions.create({
          data: {
            ...scope,
            programme_id: programmeId,
            version_no: versionNo,
            supersedes_id: supersedesId,
            regulator_authority_version_id: regulatorVersionId,
            accreditor_vocabulary_version_id: vocabulary.id,
            composition_rule: composition as unknown as Prisma.InputJsonValue,
            source_document_ref: dto.source_document_ref.trim(),
            intent_id: dto.intent_id,
            intent_digest: digest,
            created_by: ctx.userId,
          },
        }),
      audit: {
        action: 'certification_rule.version.appended',
        resourceType: 'certification_rule_versions',
      },
    });
    return toCertificationResponse(row, replayed);
  }

  /** One programme's certification rule history, newest first. */
  async listForProgramme(
    ctx: InstitutionRulesContext,
    programmeId: string,
    query: InstitutionRulesListQueryDto,
  ): Promise<InstitutionRulesCertificationPageDto> {
    await assertTvetProgrammeInLeaf(this.prisma, ctx, programmeId);
    const limit = boundedLimit(query.limit);
    const before = versionCursor(query.cursor);
    const rows = await this.prisma.certification_rule_versions.findMany({
      where: {
        tenant_id: ctx.tenantId,
        organization_id: ctx.organizationId,
        programme_id: programmeId,
        ...(before === undefined ? {} : { version_no: { lt: before } }),
      },
      orderBy: { version_no: 'desc' },
      take: limit + 1,
    });
    const page = keysetPage(rows, limit, (row) => String(row.version_no));
    return {
      items: page.items.map((row) => toCertificationResponse(row)),
      next_cursor: page.next_cursor,
      pagination: 'LIVE_KEYSET',
    };
  }
}
