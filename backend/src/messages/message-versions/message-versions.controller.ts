import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { SkipRoles } from '../../auth/skip-roles.decorator';
import { requireActorId } from '../../common/require-actor-id';
import { requireTenantId } from '../../common/require-tenant-id';
import {
  DurableProcessAdmissionGuard,
  DurableProcessOperation,
} from '../../common/durable-process/durable-process-admission.guard';
import { DurableMutation } from '../../common/durable-process/durable-mutation.decorator';
import {
  MessageVersionsService,
  toMessageVersionDto,
  type MessageActor,
} from './message-versions.service';
import {
  DurableProcessEditMessageDto,
  DurableProcessMessageHistoryDto,
  DurableProcessMessageHistoryQueryDto,
  DurableProcessMessageRetractionDto,
  DurableProcessMessageVersionDto,
  DurableProcessRetractMessageDto,
} from './dto/message-versions.dto';
import { ReplayedThrough } from '../../common/interceptors/idempotency.interceptor';
import { messageVersionReplayView } from '../message-replay-view.helper';

interface AuthenticatedRequest {
  user?: { sub?: string; userId?: string; tenant_id?: string };
}

function actorOf(req: AuthenticatedRequest): MessageActor {
  return {
    id: requireActorId(req.user?.sub ?? req.user?.userId),
    tenantId: requireTenantId(req.user?.tenant_id),
  };
}

/**
 * Message versions and retraction (BP-MESSAGE-EDIT-001, BP-MESSAGE-RETRACT-001).
 * Route role is skipped because authority is the deny-by-default capability
 * resolved from server-held role rows in the service; LB-07-COMMS keeps both
 * operations disabled.
 */
@ApiTags('Messages')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Not the sender or missing capability' })
@ApiNotFoundResponse({ description: 'Operation disabled or message not found' })
@Controller('messages')
@UseGuards(DurableProcessAdmissionGuard, SupabaseGuard, RolesGuard)
@SkipRoles()
export class MessageVersionsController {
  constructor(private readonly versions: MessageVersionsService) {}

  @Post(':messageId/versions')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Append an edited version of your message' })
  @ApiParam({ name: 'messageId', format: 'uuid' })
  @DurableMutation('message.edit')
  @ReplayedThrough(messageVersionReplayView)
  @ApiCreatedResponse({ type: DurableProcessMessageVersionDto })
  @ApiConflictResponse({ description: 'Stale base version or intent conflict' })
  async edit(
    @Param('messageId', ParseUUIDPipe) messageId: string,
    @Body() dto: DurableProcessEditMessageDto,
    @Request() req: AuthenticatedRequest,
  ): Promise<DurableProcessMessageVersionDto> {
    const result = await this.versions.edit(
      messageId,
      {
        body: dto.body,
        baseVersion: dto.base_version,
        intentId: dto.intent_id,
      },
      actorOf(req),
    );
    return toMessageVersionDto(result.version, result.replayed);
  }

  @Post(':messageId/retract')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Retract your message from every permitted view' })
  @ApiParam({ name: 'messageId', format: 'uuid' })
  @DurableMutation('message.retract')
  @ApiOkResponse({ type: DurableProcessMessageRetractionDto })
  retract(
    @Param('messageId', ParseUUIDPipe) messageId: string,
    @Body() dto: DurableProcessRetractMessageDto,
    @Request() req: AuthenticatedRequest,
  ): Promise<DurableProcessMessageRetractionDto> {
    return this.versions.retract(messageId, dto.intent_id, actorOf(req));
  }

  @Get(':messageId/versions')
  @DurableProcessOperation('message.history.read')
  @ApiOperation({
    summary: 'Edit history visible to you (newest first, max 100)',
  })
  @ApiParam({ name: 'messageId', format: 'uuid' })
  @ApiOkResponse({ type: DurableProcessMessageHistoryDto })
  history(
    @Param('messageId', ParseUUIDPipe) messageId: string,
    @Query() query: DurableProcessMessageHistoryQueryDto,
    @Request() req: AuthenticatedRequest,
  ): Promise<DurableProcessMessageHistoryDto> {
    return this.versions.history(messageId, query, actorOf(req));
  }
}
