import { Body, Controller, Get, Put, Request, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireActorId } from '../common/require-actor-id';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ChildConsentPolicy,
  ChildConsentPolicyService,
} from './child-consent-policy.service';
import { UpdateChildConsentPolicyDto } from './dto/update-child-consent-policy.dto';

/**
 * Tenant-admin configuration for the COPPA / GDPR-K child-consent policy. The
 * enforcement itself lives in StudentsMutationsService; this only reads/writes
 * the per-tenant policy in tenant_settings. Restricted to school/org admins.
 */
@ApiTags('Students')
@ApiBearerAuth('supabase-jwt')
@Controller('students/child-consent-policy')
@UseGuards(SupabaseGuard, RolesGuard)
export class ChildConsentPolicyController {
  constructor(private readonly service: ChildConsentPolicyService) {}

  private tenantId(req: RoleScopedRequest): string {
    const tenantId = req.user?.tenant_id;
    if (!tenantId) {
      throw new DomainException(
        ErrorCode.TENANT_NOT_FOUND,
        'Tenant context is required',
      );
    }
    return tenantId;
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.ORG_ADMIN)
  @ApiOperation({ summary: "Get the tenant's child-consent policy" })
  @ApiResponse({ status: 200, description: 'Policy returned' })
  async getPolicy(
    @Request() req: RoleScopedRequest,
  ): Promise<ChildConsentPolicy> {
    return this.service.getPolicy(this.tenantId(req));
  }

  @Put()
  @Roles(UserRole.ADMIN, UserRole.ORG_ADMIN)
  @ApiOperation({ summary: "Update the tenant's child-consent policy" })
  @ApiResponse({ status: 200, description: 'Updated policy returned' })
  async updatePolicy(
    @Request() req: RoleScopedRequest,
    @Body() dto: UpdateChildConsentPolicyDto,
  ): Promise<ChildConsentPolicy> {
    assertTenantWideOrganizationScope(req.organizationScope);
    return this.service.updatePolicy(
      this.tenantId(req),
      dto,
      requireActorId(req.user?.sub),
    );
  }
}
