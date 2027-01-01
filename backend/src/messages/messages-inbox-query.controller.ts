import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { GuardianThreadGuard } from './guardian-thread.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { MessagesInboxQueryService } from './messages-inbox-query.service';
import { MessageSearchQueryDto } from './dto/message-search-query.dto';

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
  @UseGuards(GuardianThreadGuard)
  @ApiOperation({ summary: "Count of the caller's unread messages (badge)" })
  unreadCount(@Req() req: AuthenticatedRequest) {
    return this.service.unreadCount(req.user.sub);
  }

  @Get('search')
  @UseGuards(GuardianThreadGuard)
  @ApiOperation({ summary: "Search the caller's messages by subject/body" })
  search(
    @Query() query: MessageSearchQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.search(req.user.sub, query.query);
  }

  @Get(':id/delivery-status')
  @UseGuards(GuardianThreadGuard)
  @ApiOperation({ summary: 'Per-recipient delivery status for a sent message' })
  @ApiParam({ name: 'id', format: 'uuid' })
  deliveryStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.deliveryStatus(req.user.sub, id);
  }
}
