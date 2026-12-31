import {
  Controller,
  Get,
  Param,
  Query,
  Request,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
  ApiResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { GuardianThreadGuard } from './guardian-thread.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';
import { ConversationMessageVersionsService } from './conversation-message-versions.service';
import {
  MessageVersionsPageDto,
  MessageVersionsQueryDto,
} from './dto/conversation-message-versions.dto';

interface AuthenticatedRequest {
  user: { sub: string; tenant_id?: string };
}

@ApiTags('Conversations')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('conversations')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles() // Same direct-messaging authority as the CRUD routes; sender-only read
export class ConversationMessageVersionsController {
  constructor(private readonly versions: ConversationMessageVersionsService) {}

  @Get('messages/:messageId/versions')
  @UseGuards(GuardianThreadGuard)
  @ApiOperation({
    summary: 'List retained sanitized versions of a message (sender only)',
  })
  @ApiParam({ name: 'messageId', format: 'uuid' })
  @ApiResponse({ status: 200, type: MessageVersionsPageDto })
  listVersions(
    @Param('messageId', ParseUUIDPipe) messageId: string,
    @Query() query: MessageVersionsQueryDto,
    @Request() req: AuthenticatedRequest,
  ): Promise<MessageVersionsPageDto> {
    return this.versions.listVersions(
      messageId,
      req.user.sub,
      requireTenantId(req.user.tenant_id),
      query,
    );
  }
}
