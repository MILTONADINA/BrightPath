import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { AlumniDmOperation } from './alumni-dm-operations';
import { AlumniDmOperationGuard } from './alumni-dm-operation.guard';
import { AlumniDmScopeService } from './alumni-dm-scope.service';
import { AlumniDirectoryService } from './alumni-directory.service';
import { filtersFromQuery } from './alumni-directory-mentorship.helper';
import {
  AlumniDirectoryCountDto,
  AlumniDirectoryEntryDto,
  AlumniDirectoryExportDto,
  AlumniDirectoryLookupParamsDto,
  AlumniDirectoryLookupQueryDto,
  AlumniDirectoryPageDto,
  AlumniDirectorySearchQueryDto,
} from './dto/alumni-directory-mentorship.dto';
import { SchoolDataExport } from '../common/decorators/school-data-export.decorator';

/**
 * Feature 45 directory routes (API Requirements). Capability-gated
 * (alumni.directory.search / .read / .export), never role-gated; every route
 * is profile-disabled until the release admits it (O-53-4).
 */
@ApiTags('Alumni Directory')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability not granted' })
@ApiNotFoundResponse({
  description: 'Not published to the caller, or RELEASE.OPERATION.DISABLED',
})
@ApiTooManyRequestsResponse({
  description: 'Rate or differencing budget exhausted',
})
@Controller('alumni/directory')
@UseGuards(SupabaseGuard, AlumniDmOperationGuard)
@Throttle({ medium: { limit: 30, ttl: 10_000 } })
export class AlumniDirectoryMentorshipController {
  constructor(
    private readonly scope: AlumniDmScopeService,
    private readonly directory: AlumniDirectoryService,
  ) {}

  @Get()
  @AlumniDmOperation('ALUMNI_DIRECTORY_SEARCH')
  @ApiOperation({ summary: 'Search published alumni fields (keyset, <=100)' })
  @ApiOkResponse({ type: AlumniDirectoryPageDto })
  async search(@Req() req: Request, @Query() q: AlumniDirectorySearchQueryDto) {
    const scope = await this.scope.resolve(req, 'alumni.directory.search');
    return this.directory.search(
      scope,
      q.purpose ?? 'DIRECTORY',
      filtersFromQuery(q),
      q.limit,
      q.after,
    );
  }

  @Get('count')
  @AlumniDmOperation('ALUMNI_DIRECTORY_COUNT')
  @ApiOperation({ summary: 'Count under the same disclosure policy as rows' })
  @ApiOkResponse({ type: AlumniDirectoryCountDto })
  async count(@Req() req: Request, @Query() q: AlumniDirectorySearchQueryDto) {
    const scope = await this.scope.resolve(req, 'alumni.directory.search');
    return this.directory.count(
      scope,
      q.purpose ?? 'DIRECTORY',
      filtersFromQuery(q),
    );
  }

  @Get(':profileId')
  @AlumniDmOperation('ALUMNI_DIRECTORY_LOOKUP')
  @ApiOperation({
    summary: 'Direct lookup of published fields (404 when hidden)',
  })
  @ApiOkResponse({ type: AlumniDirectoryEntryDto })
  async lookup(
    @Req() req: Request,
    @Param() p: AlumniDirectoryLookupParamsDto,
    @Query() q: AlumniDirectoryLookupQueryDto,
  ) {
    const scope = await this.scope.resolve(req, 'alumni.directory.read');
    return this.directory.lookup(scope, p.profileId, q.purpose ?? 'DIRECTORY');
  }

  @Post('exports')
  @SchoolDataExport()
  @HttpCode(202)
  @AlumniDmOperation('ALUMNI_DIRECTORY_EXPORT')
  @ApiOperation({
    summary: 'Export under the same policy (disabled: OWNER-EXPORT-001)',
  })
  @ApiResponse({
    status: 404,
    description:
      'RELEASE.OPERATION.DISABLED: no exports in release 1 (OWNER-EXPORT-001); nothing is exported',
  })
  async export(
    @Req() req: Request,
    @Body() _body: AlumniDirectoryExportDto,
  ): Promise<never> {
    await this.scope.resolve(req, 'alumni.directory.export');
    return this.directory.export();
  }
}
