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
import { EmploymentFindingService } from './employment-finding.service';
import { CreateEmploymentFindingDto } from './dto/employment-finding.dto';
import { EmploymentFindingView } from './dto/employment-case-response.dto';

/**
 * feature-16 FR-009: record a finding. Only the admin role within the resolved school
 * scope may act as finding officer; the service adds the effect-time conflict check.
 */
@ApiTags('Staff')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('staff')
@UseGuards(SupabaseGuard, RolesGuard)
export class EmploymentFindingController {
  constructor(private readonly findings: EmploymentFindingService) {}

  @Post(':id/employment-findings')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary:
      'Record a finding as a separate human act citing an evidence version and notice; never created by an investigation or score',
  })
  @ApiResponse({ status: 400, description: 'Invalid input or unknown record' })
  @ApiResponse({ status: 409, description: 'Intent id reuse conflict' })
  @ApiResponse({
    status: 422,
    description: 'Finding officer conflicted or correction lineage not found',
  })
  @ApiResponse({
    status: 201,
    type: EmploymentFindingView,
    description: 'Created',
  })
  record(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateEmploymentFindingDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.findings.record(
      id,
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
      dto,
      requireActorId(req.user?.sub),
    );
  }
}
