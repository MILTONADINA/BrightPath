import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { FinancePlatformInvoicesService } from './finance-platform-invoices.service';
import { PlatformInvoicesQueryDto } from './dto/platform-invoices-query.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { Request } from 'express';
import { FinancePlatformInvoiceActionsService } from './finance-platform-invoice-actions.service';
import { PlatformSubscriptionInvoiceUpdateDto } from './dto/platform-subscription-invoice-update.dto';
import { requireSubscriptionInvoiceResendKey } from './subscription-invoice-resend.helper';
import { FinancePlatformInvoiceListResponse } from './finance-platform-invoices.swagger';
import { requireActorId } from '../common/require-actor-id';

/**
 * The PLATFORM billing console's invoice read. Separate controller (and
 * separate route prefix) from FinanceSubscriptionsController on purpose: every
 * route there is scoped to the caller's own tenant, and the platform console
 * needs BrightPath's receivables across ALL tenants. PLATFORM_ADMIN only.
 */
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance/platform')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinancePlatformInvoicesController {
  constructor(
    private readonly invoices: FinancePlatformInvoicesService,
    private readonly actions: FinancePlatformInvoiceActionsService,
  ) {}

  private sub(req: Request): string {
    return requireActorId(req.user?.sub);
  }

  @Get('subscription-invoices')
  @Roles(UserRole.PLATFORM_ADMIN)
  @FinancePlatformInvoiceListResponse()
  listAll(@Query() query: PlatformInvoicesQueryDto) {
    return this.invoices.listAllTenantInvoices(
      query.page ?? 1,
      query.limit ?? 100,
    );
  }

  @Patch('subscription-invoices/:id')
  @Roles(UserRole.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Edit a tenant subscription invoice' })
  update(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PlatformSubscriptionInvoiceUpdateDto,
  ) {
    return this.actions.update(this.sub(req), id, dto);
  }

  @Post('subscription-invoices/:id/resend')
  @HttpCode(200)
  @Roles(UserRole.PLATFORM_ADMIN)
  @ApiOperation({ summary: "Re-email a tenant's subscription invoice" })
  resend(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('idempotency-key') operationKey?: string,
  ) {
    const resendKey = requireSubscriptionInvoiceResendKey(id, operationKey);
    return this.actions.resend(this.sub(req), id, resendKey);
  }

  @Get('subscription-invoices/:id/pdf')
  @Roles(UserRole.PLATFORM_ADMIN)
  @ApiOperation({ summary: "Download a tenant's subscription invoice PDF" })
  pdf(@Req() req: Request, @Param('id', ParseUUIDPipe) id: string) {
    return this.actions.pdfData(this.sub(req), id);
  }
}
