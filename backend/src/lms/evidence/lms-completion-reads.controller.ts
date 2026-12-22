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
  LmsCompletionHistoryQueryDto,
  LmsCompletionQueryDto,
  LmsCompletionViewDto,
} from './lms-evidence.dto';

/** One learner's completion evidence, for the family's named approver. */
@ApiTags('LMS Evidence')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({ description: 'Named approver required' })
@ApiNotFoundResponse({ description: 'Not found in this school' })
@ApiConflictResponse({ description: 'Not available, with a stable code' })
@Controller('lms/evidence/completion')
@UseGuards(SupabaseGuard, RolesGuard)
export class LmsCompletionReadsController {
  constructor(
    private readonly actors: LmsEvidenceActors,
    private readonly reads: LmsEvidenceReads,
  ) {}

  @Get('current')
  @SkipRoles()
  @ApiOperation({ summary: 'The latest completion evidence' })
  @ProjectedResponse(LmsCompletionViewDto)
  async current(
    @Req() req: AuthenticatedRequest,
    @Query() query: LmsCompletionQueryDto,
  ): Promise<LmsCompletionViewDto> {
    const actor = await this.actors.resolve(req, query.schoolId);
    return this.reads.completion(actor, query);
  }

  @Get('versions')
  @SkipRoles()
  @ApiOperation({ summary: 'Completion evidence history, newest first' })
  @ProjectResponseOnto(LmsCompletionViewDto)
  @ApiOkResponse({ type: [LmsCompletionViewDto] })
  async history(
    @Req() req: AuthenticatedRequest,
    @Query() query: LmsCompletionHistoryQueryDto,
  ): Promise<LmsCompletionViewDto[]> {
    const actor = await this.actors.resolve(req, query.schoolId);
    return this.reads.completionHistory(actor, query, query);
  }

  @Get('versions/:version')
  @SkipRoles()
  @ApiOperation({ summary: 'One exact completion evidence version' })
  @ProjectedResponse(LmsCompletionViewDto)
  async version(
    @Req() req: AuthenticatedRequest,
    @Param('version', ParseIntPipe) version: number,
    @Query() query: LmsCompletionQueryDto,
  ): Promise<LmsCompletionViewDto> {
    const actor = await this.actors.resolve(req, query.schoolId);
    return this.reads.completion(actor, query, version);
  }
}
