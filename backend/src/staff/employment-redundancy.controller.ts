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
import { EmploymentRedundancyService } from './employment-redundancy.service';
import { RecordRedundancyProposalDto } from './dto/employment-redundancy.dto';
import { EmploymentRedundancyProposalResultView } from './dto/employment-transition-response.dto';

/**
 * feature-16 FR-012: record a redundancy proposal. Admin authority within the resolved
 * school scope only; the proposal is refused without a published selection policy.
 */
@ApiTags('Staff')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('staff')
@UseGuards(SupabaseGuard, RolesGuard)
export class EmploymentRedundancyController {
  constructor(private readonly redundancy: EmploymentRedundancyService) {}

  @Post(':id/employment-redundancy-proposals')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary:
      'Record a redundancy proposal only with a published selection policy and all gates attached; never a decision, role label, cost or score',
  })
  @ApiResponse({ status: 400, description: 'Invalid input or unknown record' })
  @ApiResponse({ status: 409, description: 'Intent id reuse conflict' })
  @ApiResponse({
    status: 422,
    description:
      'No redundancy selection policy is configured for this school and jurisdiction',
  })
  @ApiResponse({
    status: 201,
    type: EmploymentRedundancyProposalResultView,
    description: 'Created',
  })
  propose(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordRedundancyProposalDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.redundancy.propose(
      id,
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
      dto,
      requireActorId(req.user?.sub),
    );
  }
}
