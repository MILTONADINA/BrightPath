import {
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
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
  ApiTags,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { BillingPaymentMethodsService } from './billing-payment-methods.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';

const PM_ROLES = [
  UserRole.ADMIN,
  UserRole.FINANCE,
  UserRole.BURSAR,
  UserRole.OWNER,
  UserRole.PRINCIPAL,
];

/**
 * Caller-tenant subscription payment methods: remove (soft-delete) and
 * set-default. tenant_id always from the JWT.
 */
@ApiTags('Billing')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('organization/billing/payment-methods')
@UseGuards(SupabaseGuard, RolesGuard)
export class BillingPaymentMethodsController {
  constructor(private readonly svc: BillingPaymentMethodsService) {}

  private sub(req: RoleScopedRequest): string {
    return requireActorId(req.user?.sub);
  }

  private tenant(req: RoleScopedRequest): string {
    return requireTenantId(req.user?.tenant_id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @Roles(...PM_ROLES)
  @ApiOperation({ summary: 'Remove a stored payment method' })
  @ApiParam({ name: 'id', format: 'uuid' })
  remove(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    assertTenantWideOrganizationScope(req.organizationScope);
    return this.svc.remove(this.sub(req), id, this.tenant(req));
  }

  @Post(':id/set-default')
  @HttpCode(HttpStatus.OK)
  @Roles(...PM_ROLES)
  @ApiOperation({ summary: 'Make a payment method the tenant default' })
  @ApiParam({ name: 'id', format: 'uuid' })
  setDefault(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    assertTenantWideOrganizationScope(req.organizationScope);
    return this.svc.setDefault(this.sub(req), id, this.tenant(req));
  }
}
