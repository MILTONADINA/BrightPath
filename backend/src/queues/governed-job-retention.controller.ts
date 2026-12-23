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
import { DraftJobRetentionDto } from './dto/governed-job-retention.dto';
import { JobRetentionPoliciesService } from './governed-job-retention.service';

/** Feature 55 GR-06/GR-10: operator routes; the role only selects reach. */
@ApiTags('Job Retention Policies')
@ApiBearerAuth('supabase-jwt')
@Controller('job-retention-policies')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.PLATFORM_ADMIN)
@SkipSubscription()
@Throttle({ short: { limit: 5, ttl: 1000 } })
export class JobRetentionPoliciesController {
  constructor(private readonly service: JobRetentionPoliciesService) {}

  @Get()
  @ProjectedResponse(GovernedPageDto)
  @ApiOperation({ summary: 'List job retention versions' })
  list(@Req() req: GovernedRequest, @Query() query: GovernedPageQueryDto) {
    return this.service.list(platformActor(req), query);
  }

  @Post('drafts')
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ProjectedResponse(GovernedViewDto, { created: true })
  @ApiOperation({ summary: 'Draft a job retention version' })
  draft(
    @Req() req: GovernedRequest,
    @IdempotencyKey() intentId: string,
    @Body() dto: DraftJobRetentionDto,
  ) {
    return this.service.draft(platformActor(req), intentId, dto);
  }

  @Post('drafts/:draftId/publication')
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ProjectedResponse(GovernedViewDto, { created: true })
  @ApiOperation({ summary: 'Publish a drafted job retention version' })
  publish(
    @Req() req: GovernedRequest,
    @IdempotencyKey() intentId: string,
    @Param('draftId', ParseUUIDPipe) draftId: string,
  ) {
    return this.service.publish(platformActor(req), intentId, draftId);
  }
}
