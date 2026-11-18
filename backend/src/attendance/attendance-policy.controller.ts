import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { WorkflowTransition } from '../common/decorators/workflow-transition.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  requestActorId,
  requestRoleScope,
  requestTenantId,
} from '../common/request-identity';
import {
  ATTENDANCE_APPROVER_ROLES,
  ATTENDANCE_STAFF_READ_ROLES,
} from './attendance-access';
import { AttendancePolicyService } from './attendance-policy.service';
import {
  AttendancePolicyViewDto,
  CreatePolicyDraftDto,
  PoliciesQueryDto,
  PublishPolicyDto,
} from './dto/attendance-policy.dto';
import { ReleaseJourney } from '../common/guards/release-evidence-admission.helper';
import { JOURNEY_ATTENDANCE_001 } from '../common/guards/release-journey.registry';

/** School attendance policy (BP-ATTENDANCE-POLICY-001). Leadership drafts and publishes; staff read. */
@ApiTags('Attendance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('attendance/policies')
@ReleaseJourney(JOURNEY_ATTENDANCE_001)
@UseGuards(SupabaseGuard, RolesGuard)
export class AttendancePolicyController {
  constructor(private readonly policies: AttendancePolicyService) {}

  @Post()
  @Roles(...ATTENDANCE_APPROVER_ROLES)
  @ApiOperation({
    summary:
      'Draft a new attendance policy version (no default; idempotent by intent_id)',
  })
  @ApiResponse({
    status: 201,
    description: 'Draft created or replayed',
    type: AttendancePolicyViewDto,
  })
  @ApiResponse({
    status: 409,
    description:
      'ATTENDANCE_INTENT_CONFLICT or ATTENDANCE_POLICY_VERSION_CONFLICT',
  })
  createDraft(
    @Req() req: RoleScopedRequest,
    @Body() dto: CreatePolicyDraftDto,
  ) {
    return this.policies.createDraft(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      dto,
    );
  }

  @Get()
  @Roles(...ATTENDANCE_STAFF_READ_ROLES)
  @ApiOperation({
    summary: 'List policy versions, newest first (max 100 per page)',
  })
  @ApiOkResponse({ description: 'Cursor page of policy versions' })
  list(@Req() req: RoleScopedRequest, @Query() query: PoliciesQueryDto) {
    return this.policies.list(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      query,
    );
  }

  @Get('current')
  @Roles(...ATTENDANCE_STAFF_READ_ROLES)
  @ApiOperation({
    summary: 'The published attendance policy of the caller school',
  })
  @ApiOkResponse({
    description: 'Published policy',
    type: AttendancePolicyViewDto,
  })
  @ApiResponse({
    status: 409,
    description: 'ATTENDANCE_POLICY_NOT_CONFIGURED: no published policy',
  })
  current(@Req() req: RoleScopedRequest) {
    return this.policies.current(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
    );
  }

  @Post(':id/publish')
  @WorkflowTransition('ATTENDANCE_POLICY_PUBLISH')
  @Roles(...ATTENDANCE_APPROVER_ROLES)
  @ApiOperation({
    summary:
      'Publish a draft policy and supersede the previous one (idempotent by intent_id)',
  })
  @ApiResponse({
    status: 201,
    description: 'Policy published (or replayed)',
    type: AttendancePolicyViewDto,
  })
  @ApiResponse({
    status: 409,
    description:
      'ATTENDANCE_POLICY_NOT_CONFIGURED, ATTENDANCE_POLICY_NOT_DRAFT or ATTENDANCE_INTENT_CONFLICT',
  })
  publish(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PublishPolicyDto,
  ) {
    return this.policies.publish(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      id,
      dto,
    );
  }
}
