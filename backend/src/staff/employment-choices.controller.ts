import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { requireTenantId } from '../common/require-tenant-id';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  EMPLOYMENT_CAPABILITIES,
  EMPLOYMENT_OPERATIONS,
} from '../common/capabilities/employment-relationships.capabilities';
import { NO_STAFF_ORGANIZATION_SCOPE } from './staff-organization-scope.helper';
import {
  EmploymentAdmissionGuard,
  EmploymentCapabilityGuard,
  EmploymentOperation,
} from './employment-relationships-capability.guard';
import {
  EmploymentChoicePageDto,
  EmploymentChoicesQueryDto,
} from './employment-choices.dto';
import { EmploymentChoicesService } from './employment-choices.service';

/** The list the employment screen picks a person from (feature 17 CAP-READ). */
@ApiTags('HR Employment')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability missing' })
@Controller('hr/employment-choices')
@UseGuards(EmploymentAdmissionGuard, SupabaseGuard, EmploymentCapabilityGuard)
export class EmploymentChoicesController {
  constructor(private readonly choices: EmploymentChoicesService) {}

  @Get()
  @EmploymentOperation(
    EMPLOYMENT_OPERATIONS.LIST,
    EMPLOYMENT_CAPABILITIES.EMPLOYMENT_READ,
  )
  @ApiOperation({
    summary: 'Staff of the schools you read, with any current employment',
  })
  @ProjectedResponse(EmploymentChoicePageDto)
  list(
    @Query() query: EmploymentChoicesQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.choices.list(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
      query,
    );
  }
}
