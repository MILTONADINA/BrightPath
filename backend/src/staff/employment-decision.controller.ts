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
import { SkipRoles } from '../auth/skip-roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { rolesForEmploymentCapability as rolesFor } from '../common/capabilities/employment.capabilities';
import { NO_STAFF_ORGANIZATION_SCOPE } from './staff-organization-scope.helper';
import { EmploymentDecisionService } from './employment-decision.service';
import {
  EmploymentDecisionCommitDto,
  EmploymentDecisionCommitResultDto,
  EmploymentResponseRecordDto,
  EmploymentResponseSubmitDto,
  EmploymentResponseWaiverDto,
  EmploymentResponseWaiverRecordDto,
} from './dto/employment-decision.dto';

/**
 * feature-16 FR-006 / US-16.3: commit a high-impact decision, record the employee's
 * own response, and record a policy-defined response waiver. Role grants come from
 * the deny-by-default capability table; the service re-checks authority, case
 * relationship and conflicts at effect time (FR-020).
 */
@ApiTags('Staff')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@ApiResponse({
  status: 409,
  description: 'Intent id reuse or case state conflict',
})
@Controller('staff')
@UseGuards(SupabaseGuard, RolesGuard)
export class EmploymentDecisionController {
  constructor(private readonly decisions: EmploymentDecisionService) {}

  @Post(':id/employment-decisions')
  @Roles(...rolesFor('employment.decision.commit'))
  @ApiOperation({
    summary:
      'Commit a human-chosen high-impact decision once every gate is met; ends no employment',
  })
  @ApiCreatedResponse({ type: EmploymentDecisionCommitResultDto })
  @ApiResponse({
    status: 400,
    description: 'Matter missing or not matching the decision kind',
  })
  @ApiNotFoundResponse({ description: 'Staff member not in scope' })
  @ApiResponse({
    status: 422,
    description:
      'EMPLOYMENT.DECISION.GATES_MISSING; details.missing_gates enumerates the unmet gates',
  })
  commit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EmploymentDecisionCommitDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.decisions.commit(
      id,
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
      dto,
      requireActorId(req.user?.sub),
    );
  }

  @Post(':id/employment-responses')
  @SkipRoles()
  @ApiOperation({
    summary:
      "Record the subject employee's own response or accommodation request",
  })
  @ApiCreatedResponse({ type: EmploymentResponseRecordDto })
  @ApiResponse({ status: 400, description: 'Name exactly one matter' })
  @ApiNotFoundResponse({
    description: 'Not the subject, or the matter is not found',
  })
  respond(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EmploymentResponseSubmitDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.decisions.submitResponse(
      id,
      requireTenantId(req.user?.tenant_id),
      dto,
      requireActorId(req.user?.sub),
    );
  }

  @Post(':id/employment-response-waivers')
  @Roles(...rolesFor('employment.response.waive'))
  @ApiOperation({
    summary:
      'Record a response waiver where the published policy defines a waiver step',
  })
  @ApiCreatedResponse({ type: EmploymentResponseWaiverRecordDto })
  @ApiResponse({ status: 400, description: 'Name exactly one matter' })
  @ApiNotFoundResponse({ description: 'Staff member or matter not found' })
  @ApiResponse({
    status: 422,
    description: 'No waiver step in the policy, or the subject tried to waive',
  })
  waive(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EmploymentResponseWaiverDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.decisions.recordWaiver(
      id,
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
      dto,
      requireActorId(req.user?.sub),
    );
  }
}
