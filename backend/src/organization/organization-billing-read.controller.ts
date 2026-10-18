import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { OrganizationBillingReadService } from './organization-billing-read.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthUser } from '../auth/authenticated-request.interface';
import { UsagePeriodQueryDto } from './dto/usage-period-query.dto';
import { OrganizationTenantRootGuard } from './organization-tenant-root.guard';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';

const BILLING_READ_ROLES = [
  UserRole.ADMIN,
  UserRole.OWNER,
  UserRole.PRINCIPAL,
  UserRole.FINANCE,
  UserRole.BURSAR,
  UserRole.ORG_ADMIN,
] as const;

/**
 * Read-only SaaS billing surfaces for the caller tenant: subscription invoices,
 * saved payment methods, and usage-metering snapshots. tenant_id is always
 * derived from the JWT, never the client. Kept separate from the billing WRITE
 * controller to stay within the 150-line controller limit.
 */
@ApiTags('Organization')
@ApiBearerAuth('supabase-jwt')
@Controller('organization')
@UseGuards(SupabaseGuard, RolesGuard, OrganizationTenantRootGuard)
export class OrganizationBillingReadController {
  constructor(private readonly service: OrganizationBillingReadService) {}

  @Get('billing/invoices')
  @SkipSubscription()
  @Roles(...BILLING_READ_ROLES)
  @ApiOperation({ summary: "List the caller tenant's subscription invoices" })
  @ApiResponse({ status: 200, description: 'Invoices returned successfully' })
  listInvoices(@CurrentUser() user: AuthUser) {
    return this.service.listInvoices(user.sub, user.tenant_id);
  }

  @Get('billing/payment-methods')
  @SkipSubscription()
  @Roles(...BILLING_READ_ROLES)
  @ApiOperation({ summary: "List the caller tenant's saved payment methods" })
  @ApiResponse({
    status: 200,
    description: 'Payment methods returned successfully',
  })
  listPaymentMethods(@CurrentUser() user: AuthUser) {
    return this.service.listPaymentMethods(user.sub, user.tenant_id);
  }

  @Get('usage')
  @Roles(...BILLING_READ_ROLES)
  @ApiOperation({ summary: "The caller tenant's usage-metering snapshots" })
  @ApiResponse({ status: 200, description: 'Usage returned successfully' })
  listUsage(
    @CurrentUser() user: AuthUser,
    @Query() query: UsagePeriodQueryDto,
  ) {
    return this.service.listUsage(
      user.sub,
      user.tenant_id,
      query.periodStart,
      query.periodEnd,
    );
  }

  @Get('usage/current')
  @Roles(...BILLING_READ_ROLES)
  @ApiOperation({ summary: "The caller tenant's most recent usage snapshot" })
  @ApiResponse({
    status: 200,
    description: 'Current usage returned successfully',
  })
  currentUsage(@CurrentUser() user: AuthUser) {
    return this.service.currentUsage(user.sub, user.tenant_id);
  }
}
