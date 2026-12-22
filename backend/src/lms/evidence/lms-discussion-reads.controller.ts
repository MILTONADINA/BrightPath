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
import { LmsHistoryQueryDto, LmsSchoolQueryDto } from '../lms-lifecycle.dto';
import { LmsEvidenceActors } from './lms-evidence-actor.service';
import { LmsEvidenceReads } from './lms-evidence-reads.service';
import { LmsDiscussionPolicyViewDto } from './lms-evidence.dto';

/** Discussion policy versions, for the family's named approver. */
@ApiTags('LMS Evidence')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({ description: 'Named approver required' })
@ApiNotFoundResponse({ description: 'Not found in this school' })
@ApiConflictResponse({ description: 'Not available, with a stable code' })
@Controller('lms/evidence/discussion-policies')
@UseGuards(SupabaseGuard, RolesGuard)
export class LmsDiscussionReadsController {
  constructor(
    private readonly actors: LmsEvidenceActors,
    private readonly reads: LmsEvidenceReads,
  ) {}

  @Get('current')
  @SkipRoles()
  @ApiOperation({ summary: 'The latest discussion policy' })
  @ProjectedResponse(LmsDiscussionPolicyViewDto)
  async current(
    @Req() req: AuthenticatedRequest,
    @Query() query: LmsSchoolQueryDto,
  ): Promise<LmsDiscussionPolicyViewDto> {
    const actor = await this.actors.resolve(req, query.schoolId);
    return this.reads.discussion(actor);
  }

  @Get('versions')
  @SkipRoles()
  @ApiOperation({ summary: 'Discussion policy history, newest first' })
  @ProjectResponseOnto(LmsDiscussionPolicyViewDto)
  @ApiOkResponse({ type: [LmsDiscussionPolicyViewDto] })
  async history(
    @Req() req: AuthenticatedRequest,
    @Query() query: LmsHistoryQueryDto,
  ): Promise<LmsDiscussionPolicyViewDto[]> {
    const actor = await this.actors.resolve(req, query.schoolId);
    return this.reads.discussionHistory(actor, query);
  }

  @Get('versions/:version')
  @SkipRoles()
  @ApiOperation({ summary: 'One exact discussion policy version' })
  @ProjectedResponse(LmsDiscussionPolicyViewDto)
  async version(
    @Req() req: AuthenticatedRequest,
    @Param('version', ParseIntPipe) version: number,
    @Query() query: LmsSchoolQueryDto,
  ): Promise<LmsDiscussionPolicyViewDto> {
    const actor = await this.actors.resolve(req, query.schoolId);
    return this.reads.discussion(actor, version);
  }
}
