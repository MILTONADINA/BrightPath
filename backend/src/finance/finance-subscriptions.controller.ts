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
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiQuery,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { FinanceSubscriptionsService } from './finance-subscriptions.service';
import { FinanceSubscriptionCatalogService } from './finance-subscription-catalog.service';
import { CreateSubscriptionAddonDto } from './dto/create-subscription-addon.dto';
import { FinancePdfService } from './finance-pdf.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PlatformInvoicesQueryDto } from './dto/platform-invoices-query.dto';
import { requireActorId } from '../common/require-actor-id';
import { CursorListQueryDto } from '../common/dto/cursor-list-query.dto';
import { PaymentPageQueryDto } from './dto/payment-page-query.dto';
import { ApiCursorPage } from './dto/finance-cursor-pages.dto';
const BILLING_ROLES = [
  UserRole.ADMIN,
  UserRole.OWNER,
  UserRole.FINANCE,
  UserRole.BURSAR,
  UserRole.PLATFORM_ADMIN,
];
/** Tenant subscription reads plus guarded global catalog aliases. */
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceSubscriptionsController {
  constructor(
    private readonly subs: FinanceSubscriptionsService,
    private readonly catalog: FinanceSubscriptionCatalogService,
    private readonly pdf: FinancePdfService,
  ) {}
  private sub(req: Request): string {
    return requireActorId(req.user?.sub);
  }
  @Get('subscription-invoices')
  @Roles(...BILLING_ROLES)
  @ApiCursorPage("Current tenant's invoices (cursor page)", 'invoice')
  invoices(@Req() req: Request, @Query() query: CursorListQueryDto) {
    return this.subs.invoicePage(this.sub(req), query);
  }

  @Get('subscription-invoices/all')
  @Roles(...BILLING_ROLES)
  @ApiCursorPage('All subscription invoices (cursor page)', 'invoice')
  allInvoices(@Req() req: Request, @Query() query: CursorListQueryDto) {
    return this.subs.invoicePage(this.sub(req), query);
  }

  @Get('subscription-invoices/:id/pdf')
  @Roles(...BILLING_ROLES)
  @ApiOperation({
    summary: 'Subscription invoice PDF (base64 data-url, current tenant)',
  })
  invoicePdf(@Req() req: Request, @Param('id', ParseUUIDPipe) id: string) {
    return this.pdf.subscriptionInvoicePdf(this.sub(req), id);
  }

  @Get('subscription-invoices/recent')
  @Roles(...BILLING_ROLES)
  @ApiOperation({ summary: 'Recent subscription invoices' })
  @ApiQuery({ name: 'limit', required: false })
  recentInvoices(@Req() req: Request, @Query('limit') limit?: string) {
    const nLimit = limit ? parseInt(limit, 10) : 10;
    const size = Number.isNaN(nLimit) ? 10 : nLimit;
    return this.subs.listInvoices(this.sub(req), size);
  }

  @Get('subscription-invoices/upcoming')
  @Roles(...BILLING_ROLES)
  @ApiOperation({ summary: 'Upcoming due subscription invoices' })
  @ApiQuery({ name: 'days', required: false })
  upcomingInvoices(@Req() req: Request, @Query('days') days?: string) {
    const nDays = days ? parseInt(days, 10) : 30;
    return this.subs.upcomingInvoices(
      this.sub(req),
      Number.isNaN(nDays) ? 30 : nDays,
    );
  }

  @Get('subscription-payments')
  @Roles(...BILLING_ROLES)
  @ApiCursorPage('Subscription payments (cursor page)', 'payment')
  payments(@Req() req: Request, @Query() query: PaymentPageQueryDto) {
    return this.subs.paymentPage(this.sub(req), query);
  }

  @Get('plan-instances')
  @Roles(...BILLING_ROLES)
  @ApiOperation({ summary: 'Plan instances (current tenant)' })
  planInstances(@Req() req: Request) {
    return this.subs.listPlanInstances(this.sub(req));
  }

  @Get('billing-history')
  @Roles(...BILLING_ROLES)
  @ApiOperation({ summary: 'Billing history timeline (current tenant)' })
  billingHistory(@Req() req: Request) {
    return this.subs.billingHistory(this.sub(req));
  }

  @Get('subscription-plans')
  @Roles(...BILLING_ROLES)
  @ApiOperation({ summary: 'Subscription plan catalog' })
  plans() {
    return this.catalog.listPlans();
  }

  @Get('subscription-addons')
  @Roles(...BILLING_ROLES)
  @ApiOperation({ summary: 'Subscription addon catalog' })
  addons() {
    return this.catalog.listAddons();
  }

  @Post('subscription-addons')
  // Writes the GLOBAL addon catalog (no tenant_id) → cross-tenant, PLATFORM_ADMIN-only.
  @Roles(UserRole.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Create a subscription addon' })
  createAddon(@Body() dto: CreateSubscriptionAddonDto) {
    return this.catalog.createAddon(dto);
  }

  @Get('tenants')
  @Roles(UserRole.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'All tenants (platform admin)' })
  tenants(@Query() query: PlatformInvoicesQueryDto) {
    return this.catalog.listTenants(query.page, query.limit);
  }
}
