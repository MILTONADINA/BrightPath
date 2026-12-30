import {
  Controller,
  ForbiddenException,
  Get,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { isImpersonatedRequest } from '../common/request-identity';
import { EventFeedQueryDto, EventFeedResponseDto } from './dto/event-feed.dto';
import { EventsService } from './events.service';

@ApiTags('Events')
@ApiBearerAuth('supabase-jwt')
@Controller('events')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class EventsController {
  constructor(private readonly events: EventsService) {}

  @Get()
  @ApiOperation({
    summary: 'Read authorized durable event hints after an opaque cursor',
    description:
      'Hints are non-authoritative. Refetch each named resource through the API.',
  })
  @ApiResponse({ status: 200, type: EventFeedResponseDto })
  @ApiResponse({ status: 403, description: 'No active tenant role' })
  list(
    @Query() query: EventFeedQueryDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<EventFeedResponseDto> {
    const tenantId = request.user?.tenant_id;
    const userId = request.user?.sub ?? request.user?.userId;
    if (!tenantId || !userId) {
      throw new ForbiddenException('A tenant-bound principal is required');
    }
    // FR-007: an impersonated request never reads the subject's grants.
    const principal = isImpersonatedRequest(request)
      ? { tenantId, userId, impersonated: true }
      : { tenantId, userId };
    return this.events.list(principal, query);
  }
}
