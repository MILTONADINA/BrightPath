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
} from './governed/governed-http';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  GovernedPageDto,
  GovernedViewDto,
} from './governed/governed.responses';
import { DraftCatalogueEntryDto } from './dto/governed-operation-catalogue.dto';
import { OperationCatalogueEntriesService } from './governed-operation-catalogue.service';

/** Feature 55 GR-08/GR-10: operator routes; the role only selects reach. */
@ApiTags('Operation Catalogue Entries')
@ApiBearerAuth('supabase-jwt')
@Controller('operation-catalogue-entries')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.PLATFORM_ADMIN)
@SkipSubscription()
@Throttle({ short: { limit: 5, ttl: 1000 } })
export class OperationCatalogueEntriesController {
  constructor(private readonly service: OperationCatalogueEntriesService) {}

  @Get()
  @ProjectedResponse(GovernedPageDto)
  @ApiOperation({ summary: 'List drafted and published catalogue entries' })
  list(@Req() req: GovernedRequest, @Query() query: GovernedPageQueryDto) {
    return this.service.list(platformActor(req), query);
  }

  @Post('drafts')
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ProjectedResponse(GovernedViewDto, { created: true })
  @ApiOperation({ summary: 'Draft the entry of a compiled operation' })
  draft(
    @Req() req: GovernedRequest,
    @IdempotencyKey() intentId: string,
    @Body() dto: DraftCatalogueEntryDto,
  ) {
    return this.service.draft(platformActor(req), intentId, dto);
  }

  @Post('drafts/:draftId/publication')
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ProjectedResponse(GovernedViewDto, { created: true })
  @ApiOperation({ summary: 'Publish a drafted catalogue entry' })
  publish(
    @Req() req: GovernedRequest,
    @IdempotencyKey() intentId: string,
    @Param('draftId', ParseUUIDPipe) draftId: string,
  ) {
    return this.service.publish(platformActor(req), intentId, draftId);
  }
}
