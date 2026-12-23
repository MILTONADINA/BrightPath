import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { RolesGuard } from '../../auth/roles.guard';
import { SkipRoles } from '../../auth/skip-roles.decorator';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  ProjectedResponse,
  ProjectResponseOnto,
} from '../../common/validation/response-projection';
import { LmsEvidenceActors } from './lms-evidence-actor.service';
import { LmsEvidenceReads } from './lms-evidence-reads.service';
import {
  LmsMediaHistoryQueryDto,
  LmsMediaQueryDto,
  LmsMediaViewDto,
} from './lms-evidence.dto';

/** One material's representations, for the family's named approver. */
@ApiTags('LMS Evidence')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({ description: 'Named approver required' })
@ApiNotFoundResponse({ description: 'Not found in this school' })
@ApiConflictResponse({ description: 'Not available, with a stable code' })
@Controller('lms/evidence/media-representations')
@UseGuards(SupabaseGuard, RolesGuard)
export class LmsMediaReadsController {
  constructor(
    private readonly actors: LmsEvidenceActors,
    private readonly reads: LmsEvidenceReads,
  ) {}

  @Get('current')
  @SkipRoles()
  @ApiOperation({ summary: 'The latest representation' })
  @ProjectedResponse(LmsMediaViewDto)
  async current(
    @Req() req: AuthenticatedRequest,
    @Query() query: LmsMediaQueryDto,
  ): Promise<LmsMediaViewDto> {
    const actor = await this.actors.resolve(req, query.schoolId);
    return this.reads.media(actor, query);
  }

  @Get('versions')
  @SkipRoles()
  @ApiOperation({ summary: 'Representation history, newest first' })
  @ProjectResponseOnto(LmsMediaViewDto)
  @ApiOkResponse({ type: [LmsMediaViewDto] })
  async history(
    @Req() req: AuthenticatedRequest,
    @Query() query: LmsMediaHistoryQueryDto,
  ): Promise<LmsMediaViewDto[]> {
    const actor = await this.actors.resolve(req, query.schoolId);
    return this.reads.mediaHistory(actor, query, query);
  }

  @Get('versions/:version')
  @SkipRoles()
  @ApiOperation({ summary: 'One exact representation version' })
  @ProjectedResponse(LmsMediaViewDto)
  async version(
    @Req() req: AuthenticatedRequest,
    @Param('version', ParseIntPipe) version: number,
    @Query() query: LmsMediaQueryDto,
  ): Promise<LmsMediaViewDto> {
    const actor = await this.actors.resolve(req, query.schoolId);
    return this.reads.media(actor, query, version);
  }
}
