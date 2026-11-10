import {
  Body,
  Controller,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthUser } from '../auth/authenticated-request.interface';
import { PlatformTenantDomainService } from './platform-tenant-domain.service';
import { IssueTenantDomainClaimDto } from './dto/issue-tenant-domain-claim.dto';

/**
 * feature-36 FR-021 (BP-TENANT-DOMAIN-VERIFY-001). The routes sit under the
 * platform namespace, but the authority is the caller's OWN tenant: the path
 * tenant id must equal the caller's tenant, otherwise 404. Holding a claim
 * grants no session, tenant or school authority.
 */
@ApiTags('Platform')
@ApiBearerAuth('supabase-jwt')
@Controller('platform/tenants/:id/domain-claims')
@UseGuards(SupabaseGuard, RolesGuard)
export class PlatformTenantDomainController {
  constructor(private readonly domains: PlatformTenantDomainService) {}

  @Post()
  @Roles(UserRole.OWNER)
  @ApiOperation({
    summary:
      'Claim a custom domain for the caller tenant (pending until proven)',
  })
  @ApiResponse({
    status: 201,
    description: 'Pending claim with its challenge (or replayed)',
  })
  @ApiResponse({ status: 400, description: 'Invalid domain or intent' })
  @ApiResponse({ status: 404, description: 'Tenant not the caller tenant' })
  @ApiResponse({ status: 409, description: 'DOMAIN.CLAIM.CONFLICT' })
  async issue(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: IssueTenantDomainClaimDto,
  ) {
    const tenantId = this.ownTenant(user, id);
    return this.domains.issue(tenantId, {
      domain: dto.domain,
      intentId: dto.intent_id,
      actorId: user.sub ?? null,
    });
  }

  @Post(':claimId/verify')
  @Roles(UserRole.OWNER)
  @ApiOperation({ summary: 'Bind a pending claim on the exact DNS challenge' })
  @ApiResponse({ status: 201, description: 'Claim bound (or already bound)' })
  @ApiResponse({
    status: 404,
    description: 'Claim not found for the caller tenant',
  })
  @ApiResponse({
    status: 409,
    description: 'DOMAIN.PROOF.INVALID or DOMAIN.CLAIM.STATE_CONFLICT',
  })
  async verify(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('claimId', ParseUUIDPipe) claimId: string,
  ) {
    const tenantId = this.ownTenant(user, id);
    const verified = await this.domains.verify(tenantId, claimId);
    if (!verified) throw new NotFoundException('Domain claim not found');
    return verified;
  }

  @Post(':claimId/remove')
  @Roles(UserRole.OWNER)
  @ApiOperation({
    summary: 'Remove a bound domain claim (auditable; the row is kept)',
  })
  @ApiResponse({
    status: 201,
    description: 'Claim removed (or already removed)',
  })
  @ApiResponse({
    status: 404,
    description: 'Claim not found for the caller tenant',
  })
  @ApiResponse({ status: 409, description: 'DOMAIN.CLAIM.STATE_CONFLICT' })
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('claimId', ParseUUIDPipe) claimId: string,
  ) {
    const tenantId = this.ownTenant(user, id);
    const removed = await this.domains.remove(tenantId, claimId);
    if (!removed) throw new NotFoundException('Domain claim not found');
    return removed;
  }

  private ownTenant(user: AuthUser, pathTenantId: string): string {
    if (!user.tenant_id) throw new BadRequestException('Tenant ID required');
    if (user.tenant_id !== pathTenantId) {
      throw new NotFoundException('Tenant not found');
    }
    return user.tenant_id;
  }
}
