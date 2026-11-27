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
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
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
import { EmploymentSafeguardingService } from './employment-safeguarding.service';
import {
  EmploymentSafeguardingEscalationDto,
  EmploymentSafeguardingEscalationResultDto,
  EmploymentSafeguardingMinePageDto,
  EmploymentSafeguardingMineQueryDto,
  EmploymentSafeguardingReportDto,
  EmploymentSafeguardingReportResultDto,
} from './dto/employment-safeguarding.dto';

/**
 * feature-16 FR-016 / US-16.1: safeguarding reports, separate from HR complaints.
 * Intake is open to any staff member of the tenant (the service requires the actor's
 * staff record); the reporter sees status only. Escalation is a separately granted
 * capability and records a human act; nothing here contacts an external authority.
 */
@ApiTags('Staff')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('staff')
@UseGuards(SupabaseGuard, RolesGuard)
export class EmploymentSafeguardingController {
  constructor(private readonly safeguarding: EmploymentSafeguardingService) {}

  @Post('employment-safeguarding-reports')
  @SkipRoles()
  @ApiOperation({
    summary:
      'File a safeguarding report, separate from any complaint; contacts no external authority',
  })
  @ApiCreatedResponse({ type: EmploymentSafeguardingReportResultDto })
  @ApiNotFoundResponse({
    description: 'The caller has no staff record in this tenant',
  })
  @ApiResponse({ status: 409, description: 'Intake intent reuse conflict' })
  submit(
    @Body() dto: EmploymentSafeguardingReportDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.safeguarding.submit(
      requireTenantId(req.user?.tenant_id),
      dto,
      requireActorId(req.user?.sub),
    );
  }

  @Get('employment-safeguarding-reports/mine')
  @SkipRoles()
  @ApiOperation({
    summary:
      "The caller's own safeguarding reports: status only, at most 100 per page",
  })
  @ApiOkResponse({ type: EmploymentSafeguardingMinePageDto })
  @ApiResponse({ status: 400, description: 'Invalid pagination' })
  @ApiNotFoundResponse({
    description: 'The caller has no staff record in this tenant',
  })
  listMine(
    @Query() query: EmploymentSafeguardingMineQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.safeguarding.listMine(
      requireTenantId(req.user?.tenant_id),
      query,
      requireActorId(req.user?.sub),
    );
  }

  @Post('employment-safeguarding-reports/:id/escalations')
  @Roles(...rolesFor('employment.safeguarding.escalate'))
  @ApiOperation({
    summary:
      'Record the human escalation and optional evidence custody of a report; contacts no external authority',
  })
  @ApiCreatedResponse({ type: EmploymentSafeguardingEscalationResultDto })
  @ApiResponse({
    status: 400,
    description: 'Custody needs both fields or neither',
  })
  @ApiNotFoundResponse({ description: 'Report not found in scope' })
  @ApiResponse({ status: 409, description: 'Intent id reuse conflict' })
  @ApiResponse({
    status: 422,
    description: 'The reporter cannot escalate their own report',
  })
  escalate(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EmploymentSafeguardingEscalationDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.safeguarding.escalate(
      id,
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
      dto,
      requireActorId(req.user?.sub),
    );
  }
}
