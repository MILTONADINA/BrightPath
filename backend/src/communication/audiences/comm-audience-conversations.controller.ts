import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ProjectedResponse } from '../../common/validation/response-projection';
import { CommAudienceConversationsService } from './comm-audience-conversations.service';
import { commLifecycleActor } from './comm-lifecycle.helper';
import {
  CommAudienceConversationPageDto,
  CommAudienceConversationQueryDto,
} from './dto/comm-audience-conversation.dto';

/** features/feature-09 J010: the audience form's own conversation list. */
@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'COMM_CAPABILITY_NOT_GRANTED' })
@Controller('communication/audiences')
@UseGuards(SupabaseGuard)
export class CommAudienceConversationsController {
  constructor(
    private readonly conversations: CommAudienceConversationsService,
  ) {}

  @Get('conversation-candidates')
  @ProjectedResponse(CommAudienceConversationPageDto)
  @ApiOperation({ summary: 'List the conversations a draft may name' })
  @ApiOkResponse({ type: CommAudienceConversationPageDto })
  listConversations(
    @Query() query: CommAudienceConversationQueryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<CommAudienceConversationPageDto> {
    return this.conversations.list(commLifecycleActor(req), query);
  }
}
