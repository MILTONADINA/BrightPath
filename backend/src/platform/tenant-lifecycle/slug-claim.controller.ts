import { requestGrantPrincipalId } from '../../common/request-identity';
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
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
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
import { SlugClaimService } from './slug-claim.service';
import {
  TenancyLifecycleReserveSlugDto,
  TenancyLifecycleSlugClaimResponseDto,
  TenancyLifecycleSlugTransitionDto,
} from './dto/slug-claim.dto';
import { AdmitsRecordedTenantOwner } from '../../auth/role-grants/recorded-owner-route.helper';

/**
 * BP-TENANT-SLUG-CLAIM-001 (feature 36 FR-024). `/platform` is a namespace
 * here, not operator authority: the predicate is the caller's own tenant
 * (server-derived from the verified principal), never the path id alone.
 * The capability is deny-by-default (OWNER-GRANT-001); O-36-3 makes slugs
 * platform-assigned, so the tenant route stays refused until a grant exists.
 */
@ApiTags('Tenancy Lifecycle')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'LIFECYCLE.OPERATION.NOT_GRANTED' })
@ApiNotFoundResponse({
  description: 'TENANT.NOT_FOUND or TENANT.CLAIM.NOT_FOUND',
})
@Controller('platform/tenants/:tenantId/slug-claims')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.OWNER)
@AdmitsRecordedTenantOwner()
export class SlugClaimController {
  constructor(
    private readonly authority: TenancyLifecycleAuthority,
    private readonly slugs: SlugClaimService,
  ) {}

  private async caller(req: RoleScopedRequest & Request, tenantId: string) {
    const actor = requestGrantPrincipalId(req);
    assertOwnTenant(tenantId, requireTenantId(req.user?.tenant_id));
    await this.authority.assertGranted(actor, 'tenant.slug.claim', req);
    return actor;
  }

  @Post()
  @ApiOperation({ summary: 'Reserve a tenant slug (TENANT_SLUG_RESERVE)' })
  @ApiParam({ name: 'tenantId', format: 'uuid' })
  @ApiCreatedResponse({
    type: TenancyLifecycleSlugClaimResponseDto,
    description:
      'Reserved (a replay of the same intent returns the same claim)',
  })
  @ApiConflictResponse({
    description: 'SLUG_CONFLICT or LIFECYCLE.INTENT.CONFLICT',
  })
  async reserve(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: TenancyLifecycleReserveSlugDto,
    @Req() req: RoleScopedRequest & Request,
  ): Promise<TenancyLifecycleSlugClaimResponseDto> {
    const actor = await this.caller(req, tenantId);
    return this.slugs.reserve(tenantId, actor, dto);
  }

  @Post(':claimId/confirm')
  @ApiOperation({ summary: 'Confirm a reserved slug (TENANT_SLUG_CONFIRM)' })
  @ApiParam({ name: 'tenantId', format: 'uuid' })
  @ApiParam({ name: 'claimId', format: 'uuid' })
  @ApiCreatedResponse({ type: TenancyLifecycleSlugClaimResponseDto })
  @ApiConflictResponse({
    description: 'SLUG_CONFLICT or LIFECYCLE.INTENT.CONFLICT',
  })
  async confirm(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('claimId', ParseUUIDPipe) claimId: string,
    @Body() dto: TenancyLifecycleSlugTransitionDto,
    @Req() req: RoleScopedRequest & Request,
  ): Promise<TenancyLifecycleSlugClaimResponseDto> {
    const actor = await this.caller(req, tenantId);
    return this.slugs.confirm(tenantId, claimId, actor, dto);
  }

  @Post(':claimId/release')
  @ApiOperation({ summary: 'Release a slug claim (TENANT_SLUG_RELEASE)' })
  @ApiParam({ name: 'tenantId', format: 'uuid' })
  @ApiParam({ name: 'claimId', format: 'uuid' })
  @ApiCreatedResponse({ type: TenancyLifecycleSlugClaimResponseDto })
  @ApiConflictResponse({
    description: 'SLUG_CONFLICT or LIFECYCLE.INTENT.CONFLICT',
  })
  async release(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('claimId', ParseUUIDPipe) claimId: string,
    @Body() dto: TenancyLifecycleSlugTransitionDto,
    @Req() req: RoleScopedRequest & Request,
  ): Promise<TenancyLifecycleSlugClaimResponseDto> {
    const actor = await this.caller(req, tenantId);
    return this.slugs.release(tenantId, claimId, actor, dto);
  }
}
