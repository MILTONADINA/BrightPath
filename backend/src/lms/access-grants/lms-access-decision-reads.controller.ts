import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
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
import { LmsLifecycleScope } from '../lms-lifecycle-scope.service';
import { LmsHistoryQueryDto, LmsSchoolQueryDto } from '../lms-lifecycle.dto';
import { LmsAccommodationGrantService } from './accommodation-grant.service';
import { LmsAccessReads } from './lms-access-reads.service';
import {
  LmsAccommodationViewDto,
  LmsGuardianDecisionViewDto,
  LmsGuardianHistoryQueryDto,
} from './lms-access.dto';

/** Decision history and exact versions, for that family's named approver. */
@ApiTags('LMS Access')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({ description: 'Named approver required' })
@ApiNotFoundResponse({ description: 'Not found in this school' })
@ApiConflictResponse({ description: 'Not available, with a stable code' })
@Controller('lms/access')
@UseGuards(SupabaseGuard, RolesGuard)
export class LmsAccessDecisionReadsController {
  constructor(
    private readonly scope: LmsLifecycleScope,
    private readonly reads: LmsAccessReads,
    private readonly accommodations: LmsAccommodationGrantService,
  ) {}

  @Get('students/:studentId/accommodation-decisions/current')
  @SkipRoles()
  @ApiOperation({ summary: 'The accommodation in force for new evaluations' })
  @ProjectedResponse(LmsAccommodationViewDto)
  async currentAccommodation(
    @Req() req: AuthenticatedRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query() query: LmsSchoolQueryDto,
  ): Promise<LmsAccommodationViewDto> {
    const actor = await this.actor(req, query.schoolId);
    return this.accommodations.current(actor, studentId);
  }

  @Get('students/:studentId/accommodation-decisions/versions')
  @SkipRoles()
  @ApiOperation({ summary: 'Accommodation history, newest first' })
  @ProjectResponseOnto(LmsAccommodationViewDto)
  @ApiOkResponse({ type: [LmsAccommodationViewDto] })
  async accommodationHistory(
    @Req() req: AuthenticatedRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query() query: LmsHistoryQueryDto,
  ): Promise<LmsAccommodationViewDto[]> {
    const actor = await this.actor(req, query.schoolId);
    return this.reads.accommodations(actor, studentId, query);
  }

  @Get('students/:studentId/accommodation-decisions/versions/:version')
  @SkipRoles()
  @ApiOperation({ summary: 'One exact accommodation decision version' })
  @ProjectedResponse(LmsAccommodationViewDto)
  async accommodationVersion(
    @Req() req: AuthenticatedRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Param('version', ParseIntPipe) version: number,
    @Query() query: LmsSchoolQueryDto,
  ): Promise<LmsAccommodationViewDto> {
    const actor = await this.actor(req, query.schoolId);
    return this.reads.accommodation(actor, studentId, version);
  }

  @Get('guardian-decisions')
  @SkipRoles()
  @ApiOperation({ summary: 'One guardian grant chain, newest first' })
  @ProjectResponseOnto(LmsGuardianDecisionViewDto)
  @ApiOkResponse({ type: [LmsGuardianDecisionViewDto] })
  async guardianHistory(
    @Req() req: AuthenticatedRequest,
    @Query() query: LmsGuardianHistoryQueryDto,
  ): Promise<LmsGuardianDecisionViewDto[]> {
    const { schoolId, page, limit, ...chain } = query;
    const actor = await this.actor(req, schoolId);
    return this.reads.guardianDecisions(actor, chain, { page, limit });
  }

  @Get('guardian-decisions/:id')
  @SkipRoles()
  @ApiOperation({ summary: 'One exact guardian decision, unchanged' })
  @ProjectedResponse(LmsGuardianDecisionViewDto)
  async guardianDecision(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: LmsSchoolQueryDto,
  ): Promise<LmsGuardianDecisionViewDto> {
    const actor = await this.actor(req, query.schoolId);
    return this.reads.guardianDecision(actor, id);
  }

  private async actor(req: AuthenticatedRequest, schoolId: string) {
    const actor = await this.scope.resolve(req, schoolId);
    return {
      tenantId: actor.tenantId,
      organizationId: schoolId,
      userId: actor.personId,
    };
  }
}
