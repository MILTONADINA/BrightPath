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
import { DraftCallbackAccountDto } from './dto/governed-callback-accounts.dto';
import { ProviderCallbackAccountsService } from './governed-callback-accounts.service';

/** Feature 55 GR-05/GR-10: operator routes; the role only selects reach. */
@ApiTags('Provider Callback Accounts')
@ApiBearerAuth('supabase-jwt')
@Controller('provider-callback-accounts')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.PLATFORM_ADMIN)
@SkipSubscription()
@Throttle({ short: { limit: 5, ttl: 1000 } })
export class ProviderCallbackAccountsController {
  constructor(private readonly service: ProviderCallbackAccountsService) {}

  @Get()
  @ProjectedResponse(GovernedPageDto)
  @ApiOperation({ summary: 'List callback account versions' })
  list(@Req() req: GovernedRequest, @Query() query: GovernedPageQueryDto) {
    return this.service.list(platformActor(req), query);
  }

  @Post('drafts')
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ProjectedResponse(GovernedViewDto, { created: true })
  @ApiOperation({ summary: 'Draft a callback account version' })
  draft(
    @Req() req: GovernedRequest,
    @IdempotencyKey() intentId: string,
    @Body() dto: DraftCallbackAccountDto,
  ) {
    return this.service.draft(platformActor(req), intentId, dto);
  }

  @Post('drafts/:draftId/publication')
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ProjectedResponse(GovernedViewDto, { created: true })
  @ApiOperation({ summary: 'Publish a drafted callback account version' })
  publish(
    @Req() req: GovernedRequest,
    @IdempotencyKey() intentId: string,
    @Param('draftId', ParseUUIDPipe) draftId: string,
  ) {
    return this.service.publish(platformActor(req), intentId, draftId);
  }
}
