import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { InstitutionRulesListQueryDto } from './dto/institution-rules-common.dto';
import type { InstitutionRulesCurriculumVersionDto } from './dto/institution-rules-curriculum.dto';
import type {
  InstitutionRulesCurriculumPageDto,
  InstitutionRulesCurriculumVersionResponseDto,
} from './dto/institution-rules-responses.dto';
import { assertCurriculumRule } from './institution-rules-curriculum-shape.helper';
import { toCurriculumResponse } from './institution-rules-mappers.helper';
import { assertUniversityProgrammeInLeaf } from './institution-rules-programme.helper';
import {
  appendVersion,
  boundedLimit,
  InstitutionRulesContext,
  keysetPage,
  rulesIntentDigest,
  versionCursor,
} from './institution-rules-scope.helper';

/**
 * FR-008 (BP-BLUEPRINT-0500-001): duration, credit, grading, practical and
 * attachment are one versioned curriculum rule per programme. A programme
 * outside an illustrated duration or grade scale is governed by its own
 * version; an incomplete rule answers 422 and nothing is filled in.
 */
@Injectable()
export class InstitutionRulesCurriculumService {
  constructor(private readonly prisma: PrismaService) {}

  async appendVersion(
    ctx: InstitutionRulesContext,
    programmeId: string,
    dto: InstitutionRulesCurriculumVersionDto,
  ): Promise<InstitutionRulesCurriculumVersionResponseDto> {
    await assertUniversityProgrammeInLeaf(this.prisma, ctx, programmeId);
    const rule = assertCurriculumRule(
      JSON.parse(
        JSON.stringify({
          duration: dto.duration,
          credit: dto.credit,
          grading: dto.grading,
          practical: dto.practical,
          attachment: dto.attachment,
        }),
      ) as Record<string, unknown>,
    );
    const digest = rulesIntentDigest('university.curriculum_rule.version', {
      organization_id: ctx.organizationId,
      programme_id: programmeId,
      base_version_no: dto.base_version_no,
      rule,
      source_document_ref: dto.source_document_ref.trim(),
    });
    const scope = {
      tenant_id: ctx.tenantId,
      organization_id: ctx.organizationId,
    };
    const json = (value: unknown) => value as Prisma.InputJsonValue;
    const { row, replayed } = await appendVersion(this.prisma, ctx, {
      ruleDuty: 'university.curriculum_rule.version',
      baseVersionNo: dto.base_version_no,
      digest,
      findIntent: (db) =>
        db.curriculum_rule_versions.findFirst({
          where: { ...scope, intent_id: dto.intent_id },
        }),
      findLatest: (db) =>
        db.curriculum_rule_versions.findFirst({
          where: { ...scope, programme_id: programmeId },
          orderBy: { version_no: 'desc' },
          select: { id: true, version_no: true },
        }),
      create: (tx, versionNo, supersedesId) =>
        tx.curriculum_rule_versions.create({
          data: {
            ...scope,
            programme_id: programmeId,
            version_no: versionNo,
            supersedes_id: supersedesId,
            duration: json(rule.duration),
            credit: json(rule.credit),
            grading: json(rule.grading),
            practical: json(rule.practical),
            attachment: json(rule.attachment),
            source_document_ref: dto.source_document_ref.trim(),
            intent_id: dto.intent_id,
            intent_digest: digest,
            created_by: ctx.userId,
          },
        }),
      audit: {
        action: 'curriculum_rule.version.appended',
        resourceType: 'curriculum_rule_versions',
      },
    });
    return toCurriculumResponse(row, replayed);
  }

  /** One programme's curriculum rule history, newest first. */
  async listForProgramme(
    ctx: InstitutionRulesContext,
    programmeId: string,
    query: InstitutionRulesListQueryDto,
  ): Promise<InstitutionRulesCurriculumPageDto> {
    await assertUniversityProgrammeInLeaf(this.prisma, ctx, programmeId);
    const limit = boundedLimit(query.limit);
    const before = versionCursor(query.cursor);
    const rows = await this.prisma.curriculum_rule_versions.findMany({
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
      items: page.items.map((row) => toCurriculumResponse(row)),
      next_cursor: page.next_cursor,
      pagination: 'LIVE_KEYSET',
    };
  }
}
