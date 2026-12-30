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
import {
  SchoolCapability,
  SchoolCapabilityGuard,
  type SchoolCapabilityRequest,
} from '../auth/role-grants/school-capability.guard';
import { WorkflowTransition } from '../common/decorators/workflow-transition.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  requestActorId,
  requestRoleScope,
  requestTenantId,
} from '../common/request-identity';
import { AttendancePolicyService } from './attendance-policy.service';
import {
  AttendancePolicyViewDto,
  CreatePolicyDraftDto,
  PoliciesQueryDto,
  PublishPolicyDto,
} from './dto/attendance-policy.dto';
import { ReleaseJourney } from '../common/guards/release-evidence-admission.helper';
import { JOURNEY_ATTENDANCE_001 } from '../common/guards/release-journey.registry';
import { ApiAttendancePolicyPageOk } from './attendance-policy-docs.helper';

/** School attendance policy (BP-ATTENDANCE-POLICY-001). Leadership drafts and publishes; staff read. */
@ApiTags('Attendance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('attendance/policies')
@ReleaseJourney(JOURNEY_ATTENDANCE_001)
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
export class AttendancePolicyController {
  constructor(private readonly policies: AttendancePolicyService) {}

  @Post()
  @SchoolCapability('BP-ATTENDANCE-POLICY-001')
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
    @Req() req: SchoolCapabilityRequest,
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
  @SchoolCapability('BP-ATTENDANCE-POLICY-001', 'BP-ATTENDANCE-PROJECTION-001')
  @ApiOperation({
    summary: 'List policy versions, newest first (max 100 per page)',
  })
  @ApiAttendancePolicyPageOk()
  list(@Req() req: SchoolCapabilityRequest, @Query() query: PoliciesQueryDto) {
    return this.policies.list(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      query,
    );
  }

  @Get('current')
  @SchoolCapability('BP-ATTENDANCE-POLICY-001', 'BP-ATTENDANCE-PROJECTION-001')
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
  current(@Req() req: SchoolCapabilityRequest) {
    return this.policies.current(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
    );
  }

  @Post(':id/publish')
  @WorkflowTransition('ATTENDANCE_POLICY_PUBLISH')
  @SchoolCapability('BP-ATTENDANCE-POLICY-001')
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
    @Req() req: SchoolCapabilityRequest,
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
