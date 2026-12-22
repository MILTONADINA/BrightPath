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
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import {
  GovernedPageQueryDto,
  GovernedRequest,
  IdempotencyKey,
  platformActor,
} from '../release-control/governed/governed-http';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  GovernedPageDto,
  GovernedViewDto,
} from '../release-control/governed/governed.responses';
import { DraftWebhookRetentionDto } from './dto/governed-webhook-retention.dto';
import { WebhookRetentionPoliciesService } from './governed-webhook-retention.service';

/** Feature 55 GR-06/GR-10: operator routes; the role only selects reach. */
@ApiTags('Webhook Retention Policies')
@ApiBearerAuth('supabase-jwt')
@Controller('webhook-retention-policies')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.PLATFORM_ADMIN)
@SkipSubscription()
@Throttle({ short: { limit: 5, ttl: 1000 } })
export class WebhookRetentionPoliciesController {
  constructor(private readonly service: WebhookRetentionPoliciesService) {}

  @Get()
  @ProjectedResponse(GovernedPageDto)
  @ApiOperation({ summary: 'List webhook retention versions' })
  list(@Req() req: GovernedRequest, @Query() query: GovernedPageQueryDto) {
    return this.service.list(platformActor(req), query);
  }

  @Post('drafts')
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ProjectedResponse(GovernedViewDto, { created: true })
  @ApiOperation({ summary: 'Draft a webhook retention version' })
  draft(
    @Req() req: GovernedRequest,
    @IdempotencyKey() intentId: string,
    @Body() dto: DraftWebhookRetentionDto,
  ) {
    return this.service.draft(platformActor(req), intentId, dto);
  }

  @Post('drafts/:draftId/publication')
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ProjectedResponse(GovernedViewDto, { created: true })
  @ApiOperation({ summary: 'Publish a drafted webhook retention version' })
  publish(
    @Req() req: GovernedRequest,
    @IdempotencyKey() intentId: string,
    @Param('draftId', ParseUUIDPipe) draftId: string,
  ) {
    return this.service.publish(platformActor(req), intentId, draftId);
  }
}
