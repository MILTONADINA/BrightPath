import { Controller, Get, Request, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { FeePolicyResponses } from './dto/fee-policy.dto';
import { FeePolicySchoolListResponseDto } from './dto/fee-policy-response.dto';
import {
  FEE_POLICY_DRAFT_ROLES,
  FeePolicyRequest,
} from './fee-policy-controller.helper';
import { FeePolicySchoolsService } from './fee-policy-schools.service';
import { requireTenantId } from '../common/require-tenant-id';

/** Read-only school choices for a fee policy draft (ADR-006 leaf school scope). */
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceFeePolicySchoolsController {
  constructor(private readonly schools: FeePolicySchoolsService) {}

  @Get('fee-policy-schools')
  @ApiOperation({
    summary:
      'List the schools the caller may draft a fee policy for (max 100)',
  })
  @FeePolicyResponses([200, FeePolicySchoolListResponseDto])
  @Roles(...FEE_POLICY_DRAFT_ROLES)
  listFeePolicySchools(@Request() req: FeePolicyRequest) {
    return this.schools.list(
      req.organizationScope,
      requireTenantId(req.user.tenant_id),
    );
  }
}
