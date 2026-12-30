import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { FileIssuanceSchoolScopeDto } from './dto/api-file-issuance.dto';
import {
  FileIssuanceDocumentRequestDto,
  FileIssuanceDocumentResponseDto,
} from './dto/issued-document.dto';
import { FileIssuanceOperation } from './file-issuance-admission.guard';
import { resolveFileLifecycleScope } from './api-file-issuance.helper';
import { IssuedDocumentRequestService } from './issued-document-request.service';
import { IssuedDocumentGenerationService } from './issued-document-generation.service';
import { IssuedDocumentIssueService } from './issued-document-issue.service';
import type { IssuedDocumentView } from './issued-document-record.helper';

/**
 * Generated-document issuance (FR-008..FR-011). Route paths are proposed
 * (catalogue ids by LB-09/LB-11); no operation is admitted in release 1
 * (OWNER-EXPORT-001), so every route answers RELEASE.OPERATION.DISABLED.
 */
@ApiTags('Issued documents')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability not granted' })
@ApiNotFoundResponse({ description: 'RELEASE.OPERATION.DISABLED or not found' })
@Controller('issued-documents')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class IssuedDocumentsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly requests: IssuedDocumentRequestService,
    private readonly generation: IssuedDocumentGenerationService,
    private readonly issuance: IssuedDocumentIssueService,
  ) {}

  @Post()
  @FileIssuanceOperation('document.request')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Request an issue and freeze its complete source set',
  })
  @ApiOkResponse({ type: FileIssuanceDocumentResponseDto })
  async request(
    @Body() dto: FileIssuanceDocumentRequestDto,
    @Req() req: Request,
  ): Promise<IssuedDocumentView> {
    const scope = await resolveFileLifecycleScope(
      this.prisma,
      req,
      dto.organization_id,
    );
    return this.requests.request(scope, {
      intentId: dto.intent_id,
      purpose: dto.purpose,
      subjectId: dto.subject_id,
      locale: dto.locale,
      supersedesId: dto.supersedes_id,
    });
  }

  @Post(':id/generate')
  @FileIssuanceOperation('document.generate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Generate and verify the frozen generation (retry-safe)',
  })
  @ApiOkResponse({ type: FileIssuanceDocumentResponseDto })
  async generate(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: FileIssuanceSchoolScopeDto,
    @Req() req: Request,
  ): Promise<IssuedDocumentView> {
    const scope = await resolveFileLifecycleScope(
      this.prisma,
      req,
      dto.organization_id,
    );
    return this.generation.generate(scope, id);
  }

  @Post(':id/issue')
  @FileIssuanceOperation('document.issue')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Issue a verified document under an issuer key' })
  @ApiOkResponse({ type: FileIssuanceDocumentResponseDto })
  async issue(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: FileIssuanceSchoolScopeDto,
    @Req() req: Request,
  ): Promise<IssuedDocumentView> {
    const scope = await resolveFileLifecycleScope(
      this.prisma,
      req,
      dto.organization_id,
    );
    return this.issuance.issue(scope, id);
  }
}
