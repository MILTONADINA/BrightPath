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
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { rolesForEmploymentCapability as rolesFor } from '../common/capabilities/employment.capabilities';
import { NO_STAFF_ORGANIZATION_SCOPE } from './staff-organization-scope.helper';
import { EmploymentCaseRoleService } from './employment-case-role.service';
import {
  EmploymentCaseRoleAssignDto,
  EmploymentCaseRoleResultDto,
} from './dto/employment-case-role.dto';

/**
 * feature-16 FR-020: assign an explicit case-level role (investigator, finding officer,
 * decision-maker, appeal reviewer). The capability admits the route; the service
 * re-checks current authority and the assignee conflict rules at effect time.
 */
@ApiTags('Staff')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('staff')
@UseGuards(SupabaseGuard, RolesGuard)
export class EmploymentCaseRoleController {
  constructor(private readonly roles: EmploymentCaseRoleService) {}

  @Post('employment-complaints/:id/roles')
  @Roles(...rolesFor('employment.case.assign'))
  @ApiOperation({
    summary:
      'Assign a case-level role on a protected complaint; the assignee is conflict-checked at effect time and no case state advances',
  })
  @ApiCreatedResponse({ type: EmploymentCaseRoleResultDto })
  @ApiResponse({ status: 400, description: 'Invalid input' })
  @ApiNotFoundResponse({
    description:
      'Case not found in scope, or the assignee is not staff of the case school',
  })
  @ApiResponse({
    status: 409,
    description:
      'EMPLOYMENT.CASE.CONFLICTED_ACTOR (assignee is the subject, the complainant, already holds a case role, or is the decider being assigned as appeal reviewer), or EMPLOYMENT.IDEMPOTENCY.KEY_REUSED_WITH_DIFFERENT_REQUEST',
  })
  assign(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EmploymentCaseRoleAssignDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.roles.assign(
      id,
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
      dto,
      requireActorId(req.user?.sub),
    );
  }
}
