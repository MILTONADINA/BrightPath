import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requestGrantPrincipalId } from '../common/request-identity';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { DurableMutation } from '../common/durable-process/durable-mutation.decorator';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import { financeForbidden } from '../finance/finance-refusal';
import {
  PlatformCardCheckoutDto,
  PlatformPaymentParamDto,
  PlatformPaymentStatusDto,
  StartPlatformPaymentDto,
} from './dto/platform-payment.dto';
import type { PlatformSchoolReach } from './platform-payment-api.ports';
import { PlatformPaymentSchoolService } from './platform-payment-school.service';

/** The school predicate comes from the rows that authorized this route. */
function reachOf(req: RoleScopedRequest): PlatformSchoolReach {
  // A support session holds no paying authority, on the owner path either.
  requestGrantPrincipalId(req);
  const tenantId = req.user?.tenant_id;
  if (!tenantId) throw financeForbidden('Tenant context is required');
  return {
    tenantId,
    tenantWide: req.organizationScope?.tenantWide === true,
    organizationIds: req.organizationScope?.organizationIds ?? [],
  };
}

/** A school that has not opened yet must reach these, so no paywall. */
@ApiTags('Platform Payments')
@ApiBearerAuth('supabase-jwt')
@Controller('platform-payments')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.OWNER)
@AdmitsSchoolGrant('platform.payment.school_start')
@SkipSubscription()
export class PlatformPaymentController {
  constructor(private readonly payments: PlatformPaymentSchoolService) {}

  @ProjectResponseOnto(PlatformPaymentStatusDto)
  @Post(':paymentId/start')
  @HttpCode(HttpStatus.OK)
  @Throttle({ long: { ttl: 60000, limit: 3 } })
  @DurableMutation('platform.payment.school_start')
  @ApiOperation({
    summary: "Start the school's platform payment against its server quote",
  })
  @ApiOkResponse({ type: PlatformPaymentStatusDto })
  @ApiNotFoundResponse({ description: 'No such quote for this school' })
  @ApiServiceUnavailableResponse({ description: 'No provider is bound' })
  start(
    @Req() req: RoleScopedRequest,
    @Param() params: PlatformPaymentParamDto,
    @Body() dto: StartPlatformPaymentDto,
  ) {
    return this.payments.start(
      reachOf(req),
      params.paymentId,
      dto.phone_number,
    );
  }

  @ProjectResponseOnto(PlatformPaymentStatusDto)
  @Get(':paymentId')
  @Throttle({ medium: { ttl: 10000, limit: 30 } })
  @ApiOperation({ summary: 'Read the status of a platform payment' })
  @ApiOkResponse({ type: PlatformPaymentStatusDto })
  @ApiNotFoundResponse({ description: 'No such quote for this school' })
  status(
    @Req() req: RoleScopedRequest,
    @Param() params: PlatformPaymentParamDto,
  ) {
    return this.payments.status(reachOf(req), params.paymentId);
  }

  @ProjectResponseOnto(PlatformCardCheckoutDto)
  @Get(':paymentId/card-checkout')
  @Header('Cache-Control', 'no-store')
  @Throttle({ long: { ttl: 60000, limit: 5 } })
  @ApiOperation({
    summary: 'Read the transient card secret of a pending payment',
  })
  @ApiOkResponse({ type: PlatformCardCheckoutDto })
  @ApiNotFoundResponse({ description: 'No such quote for this school' })
  @ApiServiceUnavailableResponse({ description: 'No provider is bound' })
  cardCheckout(
    @Req() req: RoleScopedRequest,
    @Param() params: PlatformPaymentParamDto,
  ) {
    return this.payments.cardCheckout(reachOf(req), params.paymentId);
  }
}
