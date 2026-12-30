import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { NO_STAFF_ORGANIZATION_SCOPE } from './staff-organization-scope.helper';
import { EmploymentTransitionService } from './employment-transition.service';
import { EmploymentPolicyService } from './employment-policy.service';
import { CreateEmploymentTransitionDto } from './dto/employment-transition.dto';
import { CreateEmploymentPolicyDto } from './dto/employment-policy.dto';
import {
  EmploymentPolicyVersionView,
  EmploymentTransitionView,
} from './dto/employment-transition-response.dto';

/**
 * feature-16 employment exit transitions and the policy-version input they need.
 * Both routes are admin-only HR authority; role labels confer no case access
 * beyond the school scope the guard already resolved (FR-020).
 */
@ApiTags('Staff')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('staff')
@UseGuards(SupabaseGuard, RolesGuard)
export class EmploymentTransitionController {
  constructor(
    private readonly transitions: EmploymentTransitionService,
    private readonly policies: EmploymentPolicyService,
  ) {}

  @Post('employment-policies')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary:
      'Publish an append-only employment policy version for a school and jurisdiction',
  })
  @ApiResponse({ status: 400, description: 'Invalid input data' })
  @ApiResponse({
    status: 201,
    type: EmploymentPolicyVersionView,
    description: 'Created',
  })
  publishPolicy(
    @Body() dto: CreateEmploymentPolicyDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.policies.publish(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
      dto,
      requireActorId(req.user?.sub),
    );
  }

  @Post(':id/employment-transitions')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary:
      'Record an attributable employment exit transition (resignation, contract end, retirement, death closure)',
  })
  @ApiResponse({ status: 400, description: 'Invalid input or unknown staff' })
  @ApiResponse({
    status: 422,
    description:
      'Refused by a gate: missing policy, unverified intent or death report, or contract date mismatch',
  })
  @ApiResponse({ status: 409, description: 'Intent id reuse conflict' })
  @ApiResponse({
    status: 201,
    type: EmploymentTransitionView,
    description: 'Created',
  })
  recordTransition(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateEmploymentTransitionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.transitions.record(
      id,
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
      dto,
      requireActorId(req.user?.sub),
    );
  }
}
