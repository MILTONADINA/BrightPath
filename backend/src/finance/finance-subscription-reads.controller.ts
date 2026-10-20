import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { FinanceSubscriptionsService } from './finance-subscriptions.service';
import { SubscriptionPaymentsQueryDto } from './dto/subscription-payments-query.dto';
import { requireActorId } from '../common/require-actor-id';

const BILLING_READ_ROLES = [
  UserRole.ADMIN,
  UserRole.OWNER,
  UserRole.FINANCE,
  UserRole.BURSAR,
  UserRole.PLATFORM_ADMIN,
];

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceSubscriptionReadsController {
  constructor(private readonly subscriptions: FinanceSubscriptionsService) {}

  @Get('subscription-invoices/page')
  @Roles(...BILLING_READ_ROLES)
  @ApiOperation({ summary: 'Cursor-paginated subscription invoices' })
  invoices(@Req() req: Request, @Query() query: PaginationQueryDto) {
    return this.subscriptions.invoicePage(requireActorId(req.user?.sub), query);
  }

  @Get('subscription-payments/page')
  @Roles(...BILLING_READ_ROLES)
  @ApiOperation({ summary: 'Cursor-paginated subscription payments' })
  payments(@Req() req: Request, @Query() query: SubscriptionPaymentsQueryDto) {
    return this.subscriptions.paymentPage(requireActorId(req.user?.sub), query);
  }

  @Get('subscription-billing-summary')
  @Roles(...BILLING_READ_ROLES)
  @ApiOperation({ summary: 'Authoritative subscription billing aggregates' })
  summary(@Req() req: Request) {
    return this.subscriptions.billingSummary(requireActorId(req.user?.sub));
  }
}
