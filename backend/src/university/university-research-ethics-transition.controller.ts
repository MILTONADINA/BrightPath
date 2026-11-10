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
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { UniversityResearchEthicsService } from './university-research-ethics.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { RevokeEthicsApprovalDto } from './dto/university-research-ethics.dto';
import { universityAuthorizationContext } from './university-authorization-context.helper';

/**
 * UniversityResearchEthicsTransitionController - FR-007 / US-77.4. Suspends and
 * reinstates ethics approvals. A suspended approval refuses collection writes
 * from the suspension instant; reinstatement restores it. Authority is the
 * ETHICS_APPROVE capability, checked by the service before any effect.
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/research')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityResearchEthicsTransitionController {
  constructor(private readonly service: UniversityResearchEthicsService) {}

  @Post(':id/ethics-approvals/:approvalId/suspend')
  @SkipRoles()
  @ApiOperation({
    summary:
      'Suspend an ethics approval; collection is refused from the suspension instant',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiParam({ name: 'approvalId', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Ethics approval suspended' })
  @ApiResponse({ status: 403, description: 'RESEARCH.AUTHORITY.MISSING' })
  @ApiResponse({ status: 404, description: 'Ethics approval not found' })
  @ApiResponse({ status: 409, description: 'RESEARCH.INTENT.CONFLICT' })
  suspendApproval(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('approvalId', ParseUUIDPipe) approvalId: string,
    @Body() dto: RevokeEthicsApprovalDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.suspendApproval(
      universityAuthorizationContext(req),
      id,
      approvalId,
      dto,
    );
  }

  @Post(':id/ethics-approvals/:approvalId/reinstate')
  @SkipRoles()
  @ApiOperation({
    summary:
      'Reinstate a suspended ethics approval; collection is allowed again from the reinstatement instant',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiParam({ name: 'approvalId', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Ethics approval reinstated' })
  @ApiResponse({ status: 403, description: 'RESEARCH.AUTHORITY.MISSING' })
  @ApiResponse({ status: 404, description: 'Ethics approval not found' })
  @ApiResponse({ status: 409, description: 'RESEARCH.INTENT.CONFLICT' })
  reinstateApproval(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('approvalId', ParseUUIDPipe) approvalId: string,
    @Body() dto: RevokeEthicsApprovalDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.reinstateApproval(
      universityAuthorizationContext(req),
      id,
      approvalId,
      dto,
    );
  }
}
