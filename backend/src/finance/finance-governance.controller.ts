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
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireRequestSnapshot } from '../auth/request-authorization-snapshot.helper';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import {
  requestGrantPrincipalId,
  requestRoleScope,
  requestTenantId,
} from '../common/request-identity';
import { financeForbidden } from './finance-refusal';
import {
  FinanceGovernanceDraftDto,
  FinanceGovernancePublicationDto,
} from './dto/finance-governance.dto';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  FinanceGovernanceDraftPageResponseDto,
  FinanceGovernanceDraftResponseDto,
  FinanceGovernanceVersionResponseDto,
} from './dto/governed-response.dto';
import { RequisitionPageQueryDto } from './dto/requisition-page-query.dto';
import type { FinanceGovernanceActor } from './finance-governance-contract.helper';
import { FinanceGovernanceService } from './finance-governance.service';

const FIN_ROLES = [UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR];

/** Only the current session's provider-owned elevation counts as verified. */
function mfaProven(req: RoleScopedRequest, userId: string): boolean {
  try {
    const snapshot = requireRequestSnapshot(req);
    return snapshot.subjectId === userId && snapshot.mfa.sessionProven === true;
  } catch {
    return false;
  }
}

/**
 * Feature 19 FR-035. Not mounted: the module and release-catalogue owners admit
 * it. The role narrows the route; the school's exact grant decides.
 */
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance/governance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceGovernanceController {
  constructor(private readonly governance: FinanceGovernanceService) {}

  private actor(
    req: RoleScopedRequest,
    organizationId: string,
  ): FinanceGovernanceActor {
    const userId = requestGrantPrincipalId(req);
    if (!scopeCoversOrganization(requestRoleScope(req), organizationId))
      throw financeForbidden('That school is outside your authority');
    return {
      tenantId: requestTenantId(req),
      organizationId,
      userId,
      mfaVerified: mfaProven(req, userId),
      impersonated: false, // requestGrantPrincipalId refused impersonation
    };
  }

  @Get('drafts')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Fund and provider drafts (one bounded page)' })
  @ProjectedResponse(FinanceGovernanceDraftPageResponseDto)
  listDrafts(
    @Req() req: RoleScopedRequest,
    @Query() query: RequisitionPageQueryDto,
  ) {
    const userId = requestGrantPrincipalId(req);
    return this.governance.listDrafts(
      requestTenantId(req),
      requestRoleScope(req),
      query,
      {
        userId,
        mfaVerified: mfaProven(req, userId),
        impersonated: false, // requestGrantPrincipalId refused impersonation
      },
    );
  }

  @Post('drafts')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Draft a school fund or provider version' })
  @ProjectedResponse(FinanceGovernanceDraftResponseDto, { created: true })
  draft(@Req() req: RoleScopedRequest, @Body() dto: FinanceGovernanceDraftDto) {
    const { organization_id, ...body } = dto;
    return this.governance.draft(this.actor(req, organization_id), body);
  }

  @Post('publications')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Publish or retire a draft as a named approver' })
  @ApiConflictResponse({ description: 'Not available or stale version' })
  @ProjectedResponse(FinanceGovernanceVersionResponseDto, { created: true })
  publish(
    @Req() req: RoleScopedRequest,
    @Body() dto: FinanceGovernancePublicationDto,
  ) {
    const { organization_id, ...publication } = dto;
    return this.governance.publish(
      this.actor(req, organization_id),
      publication,
    );
  }
}
