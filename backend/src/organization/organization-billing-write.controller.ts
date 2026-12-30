import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { OrganizationBillingWriteService } from './organization-billing-write.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthUser } from '../auth/authenticated-request.interface';
import { CreatePaymentMethodDto } from './dto/create-payment-method.dto';
import { OrganizationTenantRootGuard } from './organization-tenant-root.guard';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { ReleaseOperationDisabled } from '../common/decorators/release-operation-disabled.decorator';

const BILLING_WRITE_ROLES = [
  UserRole.ADMIN,
  UserRole.OWNER,
  UserRole.PRINCIPAL,
  UserRole.FINANCE,
  UserRole.BURSAR,
  UserRole.ORG_ADMIN,
] as const;

/**
 * Write/action SaaS billing surfaces for the caller tenant: adding a saved
 * payment method and downloading a subscription-invoice PDF. tenant_id is always
 * derived from the JWT, never the client. Kept separate from the billing READ
 * controller to stay within the 150-line controller limit.
 */
@ApiTags('Organization')
@ApiBearerAuth('supabase-jwt')
@Controller('organization')
@UseGuards(SupabaseGuard, RolesGuard, OrganizationTenantRootGuard)
export class OrganizationBillingWriteController {
  constructor(private readonly service: OrganizationBillingWriteService) {}

  @Post('billing/payment-methods')
  @Roles(...BILLING_WRITE_ROLES)
  @ApiOperation({
    summary: "Add a saved payment method to the caller's tenant",
  })
  @ApiResponse({ status: 201, description: 'Payment method created' })
  @ApiResponse({ status: 404, description: 'Tenant not found' })
  createPaymentMethod(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreatePaymentMethodDto,
  ) {
    return this.service.createPaymentMethod(user.sub, dto, user.tenant_id);
  }

  @Get('billing/invoices/:id/download')
  @ReleaseOperationDisabled('organization.billing.invoice.download')
  @SkipSubscription()
  @Roles(...BILLING_WRITE_ROLES)
  @ApiOperation({
    summary: 'Download a subscription invoice PDF (base64 data-url)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Signed download URL returned' })
  @ApiResponse({ status: 404, description: 'Invoice not found' })
  downloadInvoice(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.invoiceDownloadUrl(user.sub, id, user.tenant_id);
  }
}
