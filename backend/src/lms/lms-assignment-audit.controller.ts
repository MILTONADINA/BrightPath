import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { LMS_ASSIGNMENT_MODEL_CAPABILITIES as CAP } from '../common/capabilities/lms-assignment-model.capabilities';
import {
  LmsAssignmentModelConsequenceDto,
  LmsAssignmentModelPageQueryDto,
} from './dto/lms-assignment-model.dto';
import {
  LmsAssignmentAttemptVersionPageDto,
  LmsAssignmentConsequenceViewDto,
  LmsAssignmentLatenessPageDto,
} from './dto/lms-assignment-model-response.dto';
import { LMS_ASSIGNMENT_AUTHOR_ROLES } from './lms-access-roles';
import {
  LmsCapabilityGuard,
  RequireLmsCapability,
} from './lms-capability.guard';
import {
  LmsAssignmentModelCapabilityGuard,
  RequireLmsAssignmentModelCapability,
  assignmentCapabilityDenied,
} from './lms-assignment-model-capability.guard';
import { LmsAssignmentAuditService } from './lms-assignment-audit.service';
import { LmsLatenessConsequenceService } from './lms-lateness-consequence.service';
import { requireIdempotencyKey } from './lms-idempotency-header.helper';
import {
  AdmitsStaffByGrant,
  reachRows,
} from '../auth/role-grants/staff-grant-route';
import { assignmentSchool } from '../auth/role-grants/staff-route-schools';

/**
 * Audit reads and lateness: the retained attempt versions, lateness facts and the separate
 * consequence decision. Each route needs its exact capability (deny-by-default) on top of
 * an authoring role row in the assignment's school.
 */
@ApiTags('LMS')
@ApiBearerAuth('supabase-jwt')
@Controller('lms')
@UseGuards(
  SupabaseGuard,
  RolesGuard,
  LmsCapabilityGuard,
  LmsAssignmentModelCapabilityGuard,
)
@RequireLmsCapability('assessment')
@Roles(...LMS_ASSIGNMENT_AUTHOR_ROLES)
export class LmsAssignmentAuditController {
  constructor(
    private readonly auditService: LmsAssignmentAuditService,
    private readonly consequenceService: LmsLatenessConsequenceService,
  ) {}

  @Get('assignments/:id/attempts/:attemptId/versions')
  @RequireLmsAssignmentModelCapability(CAP.ATTEMPT_AUDIT_READ)
  @ApiOperation({
    summary: 'Audit read of the retained versions of an attempt',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiParam({ name: 'attemptId', format: 'uuid' })
  @ApiOkResponse({ type: LmsAssignmentAttemptVersionPageDto })
  versions(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('attemptId', ParseUUIDPipe) attemptId: string,
    @Query() query: LmsAssignmentModelPageQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<LmsAssignmentAttemptVersionPageDto> {
    return this.auditService.versions(
      req.user.sub,
      id,
      attemptId,
      query,
      req.authorizedRoleRows ?? [],
    );
  }

  @AdmitsStaffByGrant(assignmentSchool, assignmentCapabilityDenied)
  @Get('assignments/:id/lateness')
  @RequireLmsAssignmentModelCapability(CAP.LATENESS_READ)
  @ApiOperation({
    summary: 'Lateness facts (facts only; consequences are separate)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: LmsAssignmentLatenessPageDto })
  lateness(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: LmsAssignmentModelPageQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<LmsAssignmentLatenessPageDto> {
    return this.auditService.lateness(req.user.sub, id, query, reachRows(req));
  }

  @AdmitsStaffByGrant(assignmentSchool, assignmentCapabilityDenied)
  @Post('assignments/:id/lateness/:factId/consequence')
  @HttpCode(HttpStatus.OK)
  @RequireLmsAssignmentModelCapability(CAP.LATENESS_DECIDE)
  @Throttle({ long: { limit: 30, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Record an authorized late-work consequence decision',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiParam({ name: 'factId', format: 'uuid' })
  @ApiOkResponse({ type: LmsAssignmentConsequenceViewDto })
  decide(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('factId', ParseUUIDPipe) factId: string,
    @Body() dto: LmsAssignmentModelConsequenceDto,
    @Req() req: RoleScopedRequest,
  ): Promise<LmsAssignmentConsequenceViewDto> {
    requireIdempotencyKey(req.headers);
    return this.consequenceService.decide(
      req.user.sub,
      id,
      factId,
      dto,
      reachRows(req),
    );
  }
}
