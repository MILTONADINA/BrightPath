import { Controller, Get, Header, Query, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import {
  PlatformPaymentReviewPageDto,
  PlatformPaymentReviewQueryDto,
} from './dto/platform-payment.dto';
import { PlatformPaymentReviewService } from './platform-payment-review.service';

/** INV-AUTHZ-044: a live operator grant, never the role label alone. */
@ApiTags('Platform Admin')
@ApiBearerAuth('supabase-jwt')
@Controller('platform/payments')
@UseGuards(SupabaseGuard, RolesGuard, PlatformOperatorGrantGuard)
@Roles(UserRole.PLATFORM_ADMIN)
@SkipSubscription()
export class PlatformPaymentReviewController {
  constructor(private readonly review: PlatformPaymentReviewService) {}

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
