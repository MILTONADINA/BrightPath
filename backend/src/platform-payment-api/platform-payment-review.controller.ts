import { Controller, Get, Header, Query, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { RequireMfaProof } from '../auth/mfa-proof.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import {
  PlatformPaymentDuty,
  PlatformPaymentOperatorGuard,
} from './platform-payment-operator.guard';
import {
  PlatformPaymentReviewPageDto,
  PlatformPaymentReviewQueryDto,
} from './dto/platform-payment.dto';
import { PlatformPaymentReviewService } from './platform-payment-review.service';

/** Signed roster duty plus live operator grant, never a role label. */
@ApiTags('Platform Admin')
@ApiBearerAuth('supabase-jwt')
@Controller('platform/payments')
@UseGuards(SupabaseGuard, PlatformPaymentOperatorGuard)
@RequireMfaProof()
@SkipSubscription()
export class PlatformPaymentReviewController {
  constructor(private readonly review: PlatformPaymentReviewService) {}

  @PlatformPaymentDuty('platform.payment.review')
  @ProjectResponseOnto(PlatformPaymentReviewPageDto)
  @Get('review')
  @Header('Cache-Control', 'no-store')
  @Throttle({ medium: { ttl: 10000, limit: 10 } })
  @ApiOperation({
    summary: 'List attempted platform payments that are not finished',
  })
  @ApiOkResponse({ type: PlatformPaymentReviewPageDto })
  @ApiForbiddenResponse({ description: 'Live platform operator only' })
  list(
    @Req() req: RoleScopedRequest,
    @Query() query: PlatformPaymentReviewQueryDto,
  ) {
    return this.review.list(req.user?.sub ?? '', query);
  }
}
