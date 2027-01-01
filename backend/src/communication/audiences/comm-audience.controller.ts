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
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { DurableMutation } from '../../common/durable-process/durable-mutation.decorator';
import { ProjectedResponse } from '../../common/validation/response-projection';
import { CommAudienceCandidatesService } from './comm-audience-candidates.service';
import { CommAudienceConversationsService } from './comm-audience-conversations.service';
import { CommAudienceDraftService } from './comm-audience-draft.service';
import { CommAudiencePublishService } from './comm-audience-publish.service';
import { CommAudienceReadService } from './comm-audience-read.service';
import { commLifecycleActor } from './comm-lifecycle.helper';
import {
  CommAudienceDraftPageDto,
  CommAudienceDraftResponseDto,
  CommAudienceListQueryDto,
  CommAudienceMemberPageDto,
  CommAudiencePageDto,
  CommAudienceResponseDto,
  DraftCommAudienceDto,
  PublishCommAudienceDto,
} from './dto/comm-audience.dto';
import {
  CommAudienceCandidatePageDto,
  CommAudienceCandidateQueryDto,
} from './dto/comm-audience-candidate.dto';
import {
  CommAudienceConversationPageDto,
  CommAudienceConversationQueryDto,
} from './dto/comm-audience-conversation.dto';

/**
 * features/feature-09 audience lifecycle. No route carries a release operation,
 * so a release runtime refuses all of them until the catalogue admits them.
 */
@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description:
    'COMM_CAPABILITY_NOT_GRANTED, COMM_APPROVER_REQUIRED_INVITE_AND_NAME or COMM_SELF_APPROVAL_REFUSED',
})
@Controller('communication/audiences')
@UseGuards(SupabaseGuard)
export class CommAudienceController {
  constructor(
    private readonly drafts: CommAudienceDraftService,
    private readonly publisher: CommAudiencePublishService,
    private readonly reads: CommAudienceReadService,
    private readonly candidates: CommAudienceCandidatesService,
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

  @Get('member-candidates')
  @ProjectedResponse(CommAudienceCandidatePageDto)
  @ApiOperation({ summary: 'List who a draft of one purpose may name' })
  @ApiOkResponse({ type: CommAudienceCandidatePageDto })
  listCandidates(
    @Query() query: CommAudienceCandidateQueryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<CommAudienceCandidatePageDto> {
    return this.candidates.list(commLifecycleActor(req), query);
  }

  @Post('drafts')
  @DurableMutation('communication.audience.draft')
  @Throttle({ long: { ttl: 60000, limit: 30 } })
  @ProjectedResponse(CommAudienceDraftResponseDto)
  @ApiOperation({ summary: 'Draft an audience for one stated purpose' })
  @ApiCreatedResponse({ type: CommAudienceDraftResponseDto })
  draft(
    @Body() dto: DraftCommAudienceDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<CommAudienceDraftResponseDto> {
    return this.drafts.draft(commLifecycleActor(req), dto);
  }

  @Post('drafts/:id/publish')
  @DurableMutation('communication.audience.publish')
  @Throttle({ long: { ttl: 60000, limit: 30 } })
  @ProjectedResponse(CommAudienceResponseDto)
  @ApiOperation({
    summary: 'Publish a draft as a school-named approver who did not draft it',
  })
  @ApiCreatedResponse({ type: CommAudienceResponseDto })
  publish(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PublishCommAudienceDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<CommAudienceResponseDto> {
    return this.publisher.publish(commLifecycleActor(req), id, dto);
  }

  @Get('drafts')
  @ProjectedResponse(CommAudienceDraftPageDto)
  @ApiOperation({ summary: "List a school's audience drafts" })
  @ApiOkResponse({ type: CommAudienceDraftPageDto })
  listDrafts(
    @Query() query: CommAudienceListQueryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<CommAudienceDraftPageDto> {
    return this.reads.listDrafts(commLifecycleActor(req), query);
  }

  @Get('drafts/:id/members')
  @ProjectedResponse(CommAudienceMemberPageDto)
  @ApiOperation({ summary: 'List the members of one draft' })
  @ApiOkResponse({ type: CommAudienceMemberPageDto })
  listDraftMembers(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: CommAudienceListQueryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<CommAudienceMemberPageDto> {
    return this.reads.listDraftMembers(commLifecycleActor(req), id, query);
  }

  @Get()
  @ProjectedResponse(CommAudiencePageDto)
  @ApiOperation({ summary: "List a school's published audience versions" })
  @ApiOkResponse({ type: CommAudiencePageDto })
  listPublished(
    @Query() query: CommAudienceListQueryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<CommAudiencePageDto> {
    return this.reads.listPublished(commLifecycleActor(req), query);
  }
}
