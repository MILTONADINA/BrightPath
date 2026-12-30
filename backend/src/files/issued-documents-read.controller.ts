import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { FileIssuanceSchoolScopeDto } from './dto/api-file-issuance.dto';
import {
  FileIssuanceDocumentListQueryDto,
  FileIssuanceDocumentListResponseDto,
  FileIssuanceDocumentResponseDto,
} from './dto/issued-document.dto';
import { FileIssuanceOperation } from './file-issuance-admission.guard';
import {
  promotedContentHeaders,
  resolveFileLifecycleScope,
} from './api-file-issuance.helper';
import { IssuedDocumentReadService } from './issued-document-read.service';
import type { IssuedDocumentView } from './issued-document-record.helper';

/** Issued-document reads: state and age lists, and verified issued bytes only. */
@ApiTags('Issued documents')
@ApiBearerAuth('supabase-jwt')
@ApiNotFoundResponse({ description: 'RELEASE.OPERATION.DISABLED or not found' })
@Controller('issued-documents')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class IssuedDocumentsReadController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reader: IssuedDocumentReadService,
  ) {}

  @Get()
  @FileIssuanceOperation('document.read')
  @ApiOperation({ summary: 'List issues with state and age (keyset, max 100)' })
  @ApiOkResponse({ type: FileIssuanceDocumentListResponseDto })
  async list(
    @Query() query: FileIssuanceDocumentListQueryDto,
    @Req() req: Request,
  ) {
    const scope = await resolveFileLifecycleScope(
      this.prisma,
      req,
      query.organization_id,
    );
    return this.reader.list(scope, {
      limit: query.limit,
      cursor: query.cursor,
      state: query.state,
    });
  }

  @Get(':id')
  @FileIssuanceOperation('document.read')
  @ApiOperation({ summary: 'Issue state and age' })
  @ApiOkResponse({ type: FileIssuanceDocumentResponseDto })
  async get(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Query() query: FileIssuanceSchoolScopeDto,
    @Req() req: Request,
  ): Promise<IssuedDocumentView> {
    const scope = await resolveFileLifecycleScope(
      this.prisma,
      req,
      query.organization_id,
    );
    return this.reader.get(scope, id);
  }

  @Get(':id/content')
  @FileIssuanceOperation('document.read')
  @ApiOperation({
    summary: 'Issued bytes, re-verified against digest and issuer signature',
  })
  @ApiProduces('application/pdf')
  @ApiOkResponse({
    schema: { type: 'string', format: 'binary' },
    description: 'Issued artifact bytes',
  })
  async content(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Query() query: FileIssuanceSchoolScopeDto,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const scope = await resolveFileLifecycleScope(
      this.prisma,
      req,
      query.organization_id,
    );
    const artifact = await this.reader.readArtifact(scope, id);
    res.set(promotedContentHeaders('application/pdf')).send(artifact.bytes);
  }
}
