import { requestGrantPrincipalId } from '../../common/request-identity';
import {
  Body,
  Controller,
  Get,
  Query,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiOkResponse,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import type { RoleScopedRequest } from '../../auth/roles.guard';
import { Roles, UserRole } from '../../auth/roles.decorator';
import { requireTenantId } from '../../common/require-tenant-id';
import { TenancyLifecycleAuthority } from '../../tenancy-lifecycle/tenancy-lifecycle-authority.port';
import { assertOwnTenant } from './claim-event.helper';
import { DomainClaimService } from './domain-claim.service';
import {
  TenancyLifecycleDomainClaimResponseDto,
  TenancyLifecycleRemoveDomainDto,
  TenancyLifecycleRequestDomainClaimDto,
  TenancyLifecycleRotateDomainDto,
  TenancyLifecycleVerifyDomainDto,
} from './dto/domain-claim.dto';
import { AdmitsRecordedTenantOwner } from '../../auth/role-grants/recorded-owner-route.helper';
import {
  OwnerClaimsQueryDto,
  OwnerDomainClaimsDto,
} from './dto/owner-claims.dto';

@ApiTags('Tenancy Lifecycle')
@ApiParam({ name: 'tenantId', format: 'uuid' })
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'LIFECYCLE.OPERATION.NOT_GRANTED' })
@ApiNotFoundResponse({
  description:
    'TENANT.NOT_FOUND, TENANT.CLAIM.NOT_FOUND or RELEASE.OPERATION.DISABLED',
})
@ApiConflictResponse({
  description: 'DOMAIN_PROOF_INVALID or LIFECYCLE.INTENT.CONFLICT',
})
@Controller('platform/tenants/:tenantId/domain-claims')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.OWNER)
@AdmitsRecordedTenantOwner()
export class DomainClaimController {
  constructor(
    private readonly authority: TenancyLifecycleAuthority,
    private readonly domains: DomainClaimService,
  ) {}

  private async caller(req: RoleScopedRequest & Request, tenantId: string) {
    const actor = requestGrantPrincipalId(req);
    assertOwnTenant(tenantId, requireTenantId(req.user?.tenant_id));
    await this.authority.assertGranted(actor, 'tenant.domain.claim', req);
    return actor;
  }

  @Get()
  @ApiOperation({ summary: 'Resume active domain claims' })
  @ApiOkResponse({ type: OwnerDomainClaimsDto })
  async list(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query() query: OwnerClaimsQueryDto,
    @Req() req: RoleScopedRequest & Request,
  ): Promise<OwnerDomainClaimsDto> {
    await this.caller(req, tenantId);
    return this.domains.list(tenantId, query.cursor);
  }

  @Post()
  @ApiOperation({ summary: 'Open a domain claim (TENANT_DOMAIN_REQUEST)' })
  @ApiCreatedResponse({ type: TenancyLifecycleDomainClaimResponseDto })
  async request(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: TenancyLifecycleRequestDomainClaimDto,
    @Req() req: RoleScopedRequest & Request,
  ): Promise<TenancyLifecycleDomainClaimResponseDto> {
    const actor = await this.caller(req, tenantId);
    return this.domains.request(tenantId, actor, dto);
  }

  @Post(':claimId/verify')
  @ApiOperation({
    summary:
      'Verify against the exact provider challenge (TENANT_DOMAIN_VERIFY)',
  })
  @ApiParam({ name: 'claimId', format: 'uuid' })
  @ApiCreatedResponse({ type: TenancyLifecycleDomainClaimResponseDto })
  async verify(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('claimId', ParseUUIDPipe) claimId: string,
    @Body() dto: TenancyLifecycleVerifyDomainDto,
    @Req() req: RoleScopedRequest & Request,
  ): Promise<TenancyLifecycleDomainClaimResponseDto> {
    const actor = await this.caller(req, tenantId);
    return this.domains.verify(tenantId, claimId, actor, dto);
  }

  @Post(':claimId/rotate')
  @ApiOperation({
    summary: 'Rotate the outstanding challenge (TENANT_DOMAIN_ROTATE)',
  })
  @ApiParam({ name: 'claimId', format: 'uuid' })
  @ApiCreatedResponse({ type: TenancyLifecycleDomainClaimResponseDto })
  async rotate(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('claimId', ParseUUIDPipe) claimId: string,
    @Body() dto: TenancyLifecycleRotateDomainDto,
    @Req() req: RoleScopedRequest & Request,
  ): Promise<TenancyLifecycleDomainClaimResponseDto> {
    const actor = await this.caller(req, tenantId);
    return this.domains.rotate(tenantId, claimId, actor, dto);
  }

  @Post(':claimId/remove')
  @ApiOperation({
    summary: 'Remove a claim; also the domain-loss path (TENANT_DOMAIN_REMOVE)',
  })
  @ApiParam({ name: 'claimId', format: 'uuid' })
  @ApiCreatedResponse({ type: TenancyLifecycleDomainClaimResponseDto })
  async remove(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('claimId', ParseUUIDPipe) claimId: string,
    @Body() dto: TenancyLifecycleRemoveDomainDto,
    @Req() req: RoleScopedRequest & Request,
  ): Promise<TenancyLifecycleDomainClaimResponseDto> {
    const actor = await this.caller(req, tenantId);
    return this.domains.remove(tenantId, claimId, actor, dto);
  }
}
