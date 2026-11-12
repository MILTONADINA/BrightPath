import {
  Body,
  Controller,
  ForbiddenException,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import {
  InitiateSubscriptionMpesaPaymentDto,
  InitiateSubscriptionStripePaymentDto,
  SubscriptionMpesaInitiationResponseDto,
  SubscriptionStripeIntentResponseDto,
} from './dto/subscription-payment-initiation.dto';
import { SubscriptionMpesaPaymentService } from './subscription-mpesa-payment.service';
import { SubscriptionStripePaymentService } from './subscription-stripe-payment.service';
import { AdmitLegacyPrompt } from './legacy-prompt-admission.guard';

const SUBSCRIPTION_COLLECTION_ROLES = [
  UserRole.OWNER,
  UserRole.ADMIN,
  UserRole.FINANCE,
  UserRole.BURSAR,
  UserRole.PLATFORM_ADMIN,
];

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@Controller('finance/subscription-payments')
@UseGuards(SupabaseGuard, RolesGuard)
export class SubscriptionPaymentInitiationController {
  constructor(
    private readonly stripe: SubscriptionStripePaymentService,
    private readonly mpesa: SubscriptionMpesaPaymentService,
  ) {}

  private tenant(req: RoleScopedRequest): string {
    assertTenantWideOrganizationScope(
      req.organizationScope,
      'A tenant-wide finance role is required to pay the platform subscription',
    );
    const tenantId = req.user?.tenant_id;
    if (!tenantId) throw new ForbiddenException('Tenant context is required');
    return tenantId;
  }

  @Post('stripe/intent')
  @HttpCode(HttpStatus.OK)
  @Throttle({ long: { ttl: 60000, limit: 3 } })
  @Roles(...SUBSCRIPTION_COLLECTION_ROLES)
  @ApiOperation({
    summary:
      'Reserve the exact outstanding subscription balance and create or recover its platform Stripe intent',
  })
  @ApiOkResponse({ type: SubscriptionStripeIntentResponseDto })
  stripeIntent(
    @Req() req: RoleScopedRequest,
    @Body() dto: InitiateSubscriptionStripePaymentDto,
  ) {
    return this.stripe.initiate(this.tenant(req), dto.invoice_id);
  }

  @Post('mpesa/initiate')
  @AdmitLegacyPrompt('mpesa', 'subscription')
  @HttpCode(HttpStatus.OK)
  @Throttle({ long: { ttl: 60000, limit: 3 } })
  @Roles(...SUBSCRIPTION_COLLECTION_ROLES)
  @ApiOperation({
    summary:
      'Reserve the exact outstanding KES subscription balance and initiate one M-Pesa STK push',
  })
  @ApiOkResponse({ type: SubscriptionMpesaInitiationResponseDto })
  mpesaInitiate(
    @Req() req: RoleScopedRequest,
    @Body() dto: InitiateSubscriptionMpesaPaymentDto,
  ) {
    return this.mpesa.initiate(
      this.tenant(req),
      dto.invoice_id,
      dto.phone_number,
    );
  }
}
