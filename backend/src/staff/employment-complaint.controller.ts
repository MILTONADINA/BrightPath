import {
  Body,
  Controller,
  Get,
  Post,
  Query,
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
import { SkipRoles } from '../auth/skip-roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { NO_STAFF_ORGANIZATION_SCOPE } from './staff-organization-scope.helper';
import { EmploymentComplaintService } from './employment-complaint.service';
import {
  CreateEmploymentComplaintDto,
  ListEmploymentComplaintsQueryDto,
} from './dto/employment-complaint.dto';
import {
  EmploymentComplaintSupervisorPageView,
  EmploymentComplaintView,
} from './dto/employment-case-response.dto';

/**
 * feature-16 FR-003: complaint intake and the supervisor minimum view. Intake is
 * open to any authenticated staff member (the service requires a staff record for
 * the actor). The supervisor list is limited to supervisory roles and returns only
 * the permitted minimum.
 */
@ApiTags('Staff')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('staff')
@UseGuards(SupabaseGuard, RolesGuard)
export class EmploymentComplaintController {
  constructor(private readonly complaints: EmploymentComplaintService) {}

  @Post('employment-complaints')
  @SkipRoles()
  @ApiOperation({
    summary:
      'File a protected complaint as one case per intake intent; creates no finding, sanction or external report',
  })
  @ApiResponse({ status: 400, description: 'Invalid input or no staff record' })
  @ApiResponse({ status: 409, description: 'Intake intent reuse conflict' })
  @ApiResponse({
    status: 201,
    type: EmploymentComplaintView,
    description: 'Created',
  })
  submit(
    @Body() dto: CreateEmploymentComplaintDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.complaints.submit(
      requireTenantId(req.user?.tenant_id),
      dto,
      requireActorId(req.user?.sub),
    );
  }

  @Get('employment-complaints')
  @Roles(UserRole.PRINCIPAL, UserRole.DEPUTY_PRINCIPAL, UserRole.HOD)
  @ApiOperation({
    summary:
      'List complaints in scope for a supervisor: permitted minimum only, at most 100 per page',
  })
  @ApiResponse({ status: 400, description: 'Invalid pagination' })
  @ApiResponse({
    status: 200,
    type: EmploymentComplaintSupervisorPageView,
    description: 'OK',
  })
  listForSupervisor(
    @Query() query: ListEmploymentComplaintsQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.complaints.listForSupervisor(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
      query,
    );
  }
}
