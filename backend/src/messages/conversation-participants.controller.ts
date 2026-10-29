import {
  Controller,
  Post,
  Delete,
  Body,
  Param,
  UseGuards,
  Request,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { ConversationParticipantsService } from './conversation-participants.service';
import { AddParticipantsDto } from './dto/conversation-crud.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { ApiUuidParams } from '../common/api-uuid-params.decorator';

interface AuthenticatedRequest {
  user: { sub: string; tenant_id?: string };
}

@ApiTags('Conversations')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('conversations')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles() // Any authenticated participant can manage membership
export class ConversationParticipantsController {
  constructor(private readonly participants: ConversationParticipantsService) {}

  @Post(':id/participants')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Add participants to a conversation' })
  @ApiUuidParams(['id'], { status: 200, description: 'Participants added' })
  addParticipants(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddParticipantsDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.participants.addParticipants(
      id,
      dto.userIds,
      requireActorId(req.user?.sub),
      requireTenantId(req.user.tenant_id),
    );
  }

  @Delete(':id/participants/:userId')
  @ApiOperation({ summary: 'Remove a participant from a conversation' })
  @ApiUuidParams(['id', 'userId'], {
    status: 200,
    description: 'Participant removed',
  })
  removeParticipant(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.participants.removeParticipant(
      id,
      userId,
      requireActorId(req.user?.sub),
      requireTenantId(req.user.tenant_id),
    );
  }
}
