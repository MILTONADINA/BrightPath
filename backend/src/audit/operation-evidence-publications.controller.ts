import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Request as ExpressRequest } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { resolveSecurityActor } from '../security-ops/security-operations.helper';
import { auditRefusedAuthority } from './integrity/denied-authority-fact.helper';
import { OperationEvidencePublicationService } from './operation-evidence-publication.service';
import {
  OperationEvidencePublicationReader,
  publicationView,
} from './operation-evidence-publication-reader.service';
import {
  OperationEvidencePublicationPage,
  OperationEvidencePublicationQueryDto,
  OperationEvidencePublishDto,
  OperationEvidencePublished,
} from './dto/operation-evidence-publication.dto';
import { ProjectedResponse } from '../common/validation/response-projection';

/**
 * Restricted evidence publication (feature 55 FR-014, FR-017). The school's
 * named collectors may list; no pipeline is bound, so publication refuses.
 */
@ApiTags('Operations evidence')
@ApiBearerAuth('supabase-jwt')
@Controller('audit/operation-evidence/publications')
@UseGuards(SupabaseGuard)
export class OperationEvidencePublicationsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly writer: OperationEvidencePublicationService,
    private readonly reader: OperationEvidencePublicationReader,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Publish a validated evidence link' })
  @ProjectedResponse(OperationEvidencePublished, { created: true })
  @ApiResponse({ status: 403, description: 'Not a named collector' })
  @ApiResponse({ status: 409, description: 'Stale or reused publication' })
  @ApiResponse({ status: 422, description: 'Refused pipeline result' })
  @ApiResponse({ status: 503, description: 'Publication not available' })
  async publish(
    @Body() dto: OperationEvidencePublishDto,
    @Request() req: ExpressRequest,
  ) {
    const actor = await resolveSecurityActor(this.prisma, req.user);
    const result = await auditRefusedAuthority(
      this.prisma,
      actor,
      'operation_evidence.publish',
      () =>
        this.writer.record(actor, {
          id: dto.id,
          operationId: dto.operation_id,
          linkKind: dto.link_kind,
          evidenceKind: dto.evidence_kind ?? null,
          declaredEvidenceKinds: dto.declared_evidence_kinds,
          reference: dto.reference,
          artifactDigest: dto.artifact_digest,
          producerId: dto.producer_id,
          supersedesId: dto.supersedes_id ?? null,
          reasonReference: dto.reason_reference,
          provenanceReference: dto.provenance_reference,
          effectiveFrom: dto.effective_from,
          effectiveTo: dto.effective_to,
        }),
    );
    return {
      publication: publicationView(result.publication),
      replayed: result.replayed,
    };
  }

  @Get()
  @ApiOperation({ summary: "The caller school's evidence publications" })
  @ProjectedResponse(OperationEvidencePublicationPage)
  @ApiResponse({ status: 403, description: 'Not a named collector' })
  @ApiResponse({ status: 503, description: 'Publication not available' })
  async list(
    @Query() query: OperationEvidencePublicationQueryDto,
    @Request() req: ExpressRequest,
  ) {
    const actor = await resolveSecurityActor(this.prisma, req.user);
    return auditRefusedAuthority(
      this.prisma,
      actor,
      'operation_evidence.read',
      () => this.reader.list(actor, query),
    );
  }
}
