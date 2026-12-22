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
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  requestGrantPrincipalId,
  requestRoleScope,
  requestTenantId,
} from '../common/request-identity';
import {
  GovernedProcurementDraftDto,
  GovernedProcurementPublishDto,
} from './dto/procurement-governance.dto';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  GovernedProcurementDraftPageResponseDto,
  GovernedProcurementDraftResponseDto,
  GovernedProcurementVersionResponseDto,
} from './dto/governed-response.dto';
import { RequisitionPageQueryDto } from './dto/requisition-page-query.dto';
import {
  type ProcurementActor,
  invalidProcurement,
} from './procurement-governance-contract.helper';
import { ProcurementGovernanceService } from './procurement-governance.service';

const FIN_ROLES = [UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR];

/**
 * Feature 19 FR-031/FR-032. Not mounted: the module and release-catalogue
 * owners admit it. An impersonated session has no authority here.
 */
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance/procurement/governed')
@UseGuards(SupabaseGuard, RolesGuard)
export class ProcurementGovernanceController {
  constructor(private readonly governance: ProcurementGovernanceService) {}

  private actor(req: RoleScopedRequest): ProcurementActor {
    return {
      tenantId: requestTenantId(req),
      userId: requestGrantPrincipalId(req),
      scope: requestRoleScope(req),
    };
  }

  @Get('drafts')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Drafts awaiting publication (one bounded page)' })
  @ProjectedResponse(GovernedProcurementDraftPageResponseDto)
  listDrafts(
    @Req() req: RoleScopedRequest,
    @Query() query: RequisitionPageQueryDto,
  ) {
    return this.governance.listDrafts(this.actor(req), query);
  }

  @Post('drafts')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Draft a supplier or purchase order version' })
  @ProjectedResponse(GovernedProcurementDraftResponseDto, { created: true })
  draft(
    @Req() req: RoleScopedRequest,
    @Body() dto: GovernedProcurementDraftDto,
  ) {
    const { supplier, order, ...rest } = dto;
    if (dto.kind === 'SUPPLIER' ? order : supplier) invalidProcurement();
    return this.governance.draft(this.actor(req), {
      ...rest,
      content: dto.kind === 'SUPPLIER' ? supplier : order,
    });
  }

  @Post('drafts/:draftId/publish')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Publish a draft as a named approver' })
  @ApiParam({ name: 'draftId', format: 'uuid' })
  @ProjectedResponse(GovernedProcurementVersionResponseDto, { created: true })
  @ApiConflictResponse({
    description:
      'Approver required (details.action INVITE_AND_NAME_APPROVER), stale version, supplier not in force or order number taken',
  })
  publish(
    @Req() req: RoleScopedRequest,
    @Param('draftId', ParseUUIDPipe) draftId: string,
    @Body() dto: GovernedProcurementPublishDto,
  ) {
    return this.governance.publish(this.actor(req), draftId, dto);
  }
}
