import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { InstitutionRulesListQueryDto } from './dto/institution-rules-common.dto';
import type { InstitutionRulesRegulatorVersionDto } from './dto/institution-rules-tvet.dto';
import type {
  InstitutionRulesRegulatorPageDto,
  InstitutionRulesRegulatorVersionResponseDto,
} from './dto/institution-rules-responses.dto';
import { toRegulatorResponse } from './institution-rules-mappers.helper';
import {
  appendVersion,
  boundedLimit,
  idCursor,
  InstitutionRulesContext,
  keysetPage,
  rulesIntentDigest,
} from './institution-rules-scope.helper';

/**
 * FR-007 (BP-BLUEPRINT-0499-001): a regulator authority version is reviewed
 * data entered with its source document reference (open question 2 /
 * LB-04-FACTS: none is seeded). No regulator, country or exam body is a
 * default; the selector lists what this leaf has entered, and nothing else.
 */
@Injectable()
export class InstitutionRulesRegulatorService {
  constructor(private readonly prisma: PrismaService) {}

  async appendVersion(
    ctx: InstitutionRulesContext,
    regulatorId: string,
    dto: InstitutionRulesRegulatorVersionDto,
  ): Promise<InstitutionRulesRegulatorVersionResponseDto> {
    const effectiveFrom = dto.effective_from.slice(0, 10);
    const digest = rulesIntentDigest('tvet.regulator_authority.version', {
      organization_id: ctx.organizationId,
      regulator_id: regulatorId,
      base_version_no: dto.base_version_no,
      regulator_name: dto.regulator_name.trim(),
      jurisdiction_country: dto.jurisdiction_country,
      effective_from: effectiveFrom,
      source_document_ref: dto.source_document_ref.trim(),
    });
    const scope = {
      tenant_id: ctx.tenantId,
      organization_id: ctx.organizationId,
    };
    const { row, replayed } = await appendVersion(this.prisma, ctx, {
      baseVersionNo: dto.base_version_no,
      digest,
      findIntent: (db) =>
        db.regulator_authority_versions.findFirst({
          where: { ...scope, intent_id: dto.intent_id },
        }),
      findLatest: (db) =>
        db.regulator_authority_versions.findFirst({
          where: { ...scope, regulator_id: regulatorId },
          orderBy: { version_no: 'desc' },
          select: { id: true, version_no: true },
        }),
      create: (tx, versionNo, supersedesId) =>
        tx.regulator_authority_versions.create({
          data: {
            ...scope,
            regulator_id: regulatorId,
            version_no: versionNo,
            supersedes_id: supersedesId,
            regulator_name: dto.regulator_name.trim(),
            jurisdiction_country: dto.jurisdiction_country,
            effective_from: new Date(`${effectiveFrom}T00:00:00.000Z`),
            source_document_ref: dto.source_document_ref.trim(),
            intent_id: dto.intent_id,
            intent_digest: digest,
            created_by: ctx.userId,
          },
        }),
      audit: {
        action: 'regulator_authority.version.appended',
        resourceType: 'regulator_authority_versions',
      },
    });
    return toRegulatorResponse(row, replayed);
  }

  /** Every regulator authority version at the leaf, for the selector. */
  async listAll(
    ctx: InstitutionRulesContext,
    query: InstitutionRulesListQueryDto,
  ): Promise<InstitutionRulesRegulatorPageDto> {
    const limit = boundedLimit(query.limit);
    const after = idCursor(query.cursor);
    const rows = await this.prisma.regulator_authority_versions.findMany({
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
      items: page.items.map((row) => toRegulatorResponse(row)),
      next_cursor: page.next_cursor,
      pagination: 'LIVE_KEYSET',
    };
  }
}
