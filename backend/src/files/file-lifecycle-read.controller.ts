import { Controller, Get, Param, ParseUUIDPipe, Query, Req, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiProduces, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { FileIssuanceLifecycleResponseDto, FileIssuanceSchoolScopeDto } from './dto/api-file-issuance.dto';
import { FileIssuanceOperation } from './file-issuance-admission.guard';
import { promotedContentHeaders, resolveFileLifecycleScope } from './api-file-issuance.helper';
import { FilePromotedReadService } from './file-promoted-read.service';
import type { FileLifecycleView } from './file-lifecycle-view.helper';

/** Lifecycle reads (FR-007): state/age and proxied promoted bytes only. */
@ApiTags('Files lifecycle')
@ApiBearerAuth('supabase-jwt')
@ApiNotFoundResponse({ description: 'RELEASE.OPERATION.DISABLED or not found' })
@Controller('files')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class FileLifecycleReadController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reader: FilePromotedReadService,
  ) {}

  @Get(':id/lifecycle')
  @FileIssuanceOperation('file.read')
  @ApiOperation({ summary: 'File state and age by reference id' })
  @ApiOkResponse({ type: FileIssuanceLifecycleResponseDto })
  async lifecycle(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Query() query: FileIssuanceSchoolScopeDto,
    @Req() req: Request,
  ): Promise<FileLifecycleView> {
    const scope = await resolveFileLifecycleScope(this.prisma, req, query.organization_id);
    return this.reader.describe(scope, id);
  }

  @Get(':id/content')
  @FileIssuanceOperation('file.read')
  @Throttle({ long: { ttl: 60000, limit: 60 } })
  @ApiOperation({ summary: 'Read the promoted immutable bytes (proxied, revalidated)' })
  @ApiProduces('application/octet-stream')
  @ApiOkResponse({ description: 'Bytes byte-identical to the verified digest' })
  async content(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Query() query: FileIssuanceSchoolScopeDto,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const scope = await resolveFileLifecycleScope(this.prisma, req, query.organization_id);
    const content = await this.reader.readContent(scope, id);
    res.set(promotedContentHeaders(content.mimeType)).send(content.bytes);
  }
}
