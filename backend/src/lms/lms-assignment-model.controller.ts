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
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { LMS_ASSIGNMENT_MODEL_CAPABILITIES as CAP } from '../common/capabilities/lms-assignment-model.capabilities';
import {
  LmsAssignmentModelExtensionDto,
  LmsAssignmentModelPublishDto,
} from './dto/lms-assignment-model.dto';
import { LmsAssignmentPublishViewDto } from './dto/lms-assignment-model-response.dto';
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
import { LmsAssignmentPublishService } from './lms-assignment-publish.service';
import { LmsAssignmentExtensionService } from './lms-assignment-extension.service';
import { requireIdempotencyKey } from './lms-idempotency-header.helper';
import {
  AdmitsStaffByGrant,
  reachRows,
} from '../auth/role-grants/staff-grant-route';
import { assignmentSchool } from '../auth/role-grants/staff-route-schools';

/**
 * Staff operations of the LMS assignment model: publish and reasoned extension. Every route needs its exact capability (deny-by-default, OWNER-GRANT-001)
 * on top of an authoring role row in the assignment's school.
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
export class LmsAssignmentModelController {
  constructor(
    private readonly publishService: LmsAssignmentPublishService,
    private readonly extensionService: LmsAssignmentExtensionService,
  ) {}

  @AdmitsStaffByGrant(assignmentSchool, assignmentCapabilityDenied)
  @Post('assignments/:id/publish')
  @HttpCode(HttpStatus.OK)
  @RequireLmsAssignmentModelCapability(CAP.PUBLISH)
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Publish a draft and bind its immutable policy version',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 422,
    description: 'ASSIGNMENT_POLICY_INVALID with the failing inputs',
  })
  @ApiResponse({
    status: 409,
    description:
      'ASSIGNMENT_VERSION_CONFLICT, ASSIGNMENT_CREATOR_STALE, or LMS.ACCOMMODATION_POLICY.NOT_CONFIGURED (no accommodation partition in this school; LB-07 open)',
  })
  @ApiResponse({
    status: 200,
    type: LmsAssignmentPublishViewDto,
    description: 'OK',
  })
  publish(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsAssignmentModelPublishDto,
    @Req() req: RoleScopedRequest,
  ) {
    requireIdempotencyKey(req.headers);
    return this.publishService.publish(req.user.sub, id, dto, reachRows(req));
  }

  @AdmitsStaffByGrant(assignmentSchool, assignmentCapabilityDenied)
  @Post('assignments/:id/extensions')
  @HttpCode(HttpStatus.OK)
  @RequireLmsAssignmentModelCapability(CAP.EXTEND)
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Record a reasoned superseding extension or correction',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: LmsAssignmentPublishViewDto })
  extend(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsAssignmentModelExtensionDto,
    @Req() req: RoleScopedRequest,
  ): Promise<LmsAssignmentPublishViewDto> {
    requireIdempotencyKey(req.headers);
    return this.extensionService.extend(req.user.sub, id, dto, reachRows(req));
  }
}
