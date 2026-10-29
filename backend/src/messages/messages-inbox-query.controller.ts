import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { MessagesInboxQueryService } from './messages-inbox-query.service';
import { MessageSearchQueryDto } from './dto/message-search-query.dto';
import { requireActorId } from '../common/require-actor-id';
import { ApiUuidParams } from '../common/api-uuid-params.decorator';

/**
 * Read surfaces the portal's messages inbox needs (unread badge, search,
 * delivery tracking). Shares the `messages` base path with
 * RealTimeMessagesController; @SkipRoles matches that sibling — messaging is
 * available to any authenticated user and every handler is self-scoped.
 */
@ApiTags('Real-Time Messages')
@ApiBearerAuth('supabase-jwt')
@Controller('messages')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class MessagesInboxQueryController {
  constructor(private readonly service: MessagesInboxQueryService) {}

  @Get('unread-count')
  @ApiOperation({ summary: "Count of the caller's unread messages (badge)" })
  unreadCount(@Req() req: AuthenticatedRequest) {
    return this.service.unreadCount(requireActorId(req.user?.sub));
  }

  @Get('search')
  @ApiOperation({ summary: "Search the caller's messages by subject/body" })
  search(
    @Query() query: MessageSearchQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.search(requireActorId(req.user?.sub), query.query);
  }

  @Get(':id/delivery-status')
  @ApiOperation({ summary: 'Per-recipient delivery status for a sent message' })
  @ApiUuidParams(['id'], {
    status: 200,
    description: 'Per-recipient delivery status',
  })
  deliveryStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.deliveryStatus(requireActorId(req.user?.sub), id);
  }
}
