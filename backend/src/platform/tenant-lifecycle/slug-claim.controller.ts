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
import { SlugClaimService } from './slug-claim.service';
import {
  TenancyLifecycleReserveSlugDto,
  TenancyLifecycleSlugClaimResponseDto,
  TenancyLifecycleSlugTransitionDto,
} from './dto/slug-claim.dto';
import { AdmitsRecordedTenantOwner } from '../../auth/role-grants/recorded-owner-route.helper';
import {
  OwnerClaimsQueryDto,
  OwnerSlugClaimsDto,
} from './dto/owner-claims.dto';

@ApiTags('Tenancy Lifecycle')
@ApiParam({ name: 'tenantId', format: 'uuid' })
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

  @Get()
  @ApiOperation({ summary: 'Resume active slug claims of the recorded owner' })
  @ApiOkResponse({ type: OwnerSlugClaimsDto })
  async list(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query() query: OwnerClaimsQueryDto,
    @Req() req: RoleScopedRequest & Request,
  ): Promise<OwnerSlugClaimsDto> {
    await this.caller(req, tenantId);
    return this.slugs.list(tenantId, query.cursor);
  }

  @Post()
  @ApiOperation({ summary: 'Reserve a tenant slug (TENANT_SLUG_RESERVE)' })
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
