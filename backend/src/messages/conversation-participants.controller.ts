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
  ApiParam,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { ConversationParticipantsService } from './conversation-participants.service';
import { AddParticipantsDto } from './dto/conversation-crud.dto';
import { ConversationGroupSessionGuard } from './conversation-group-session.guard';
import { requireTenantId } from '../common/require-tenant-id';

interface AuthenticatedRequest {
  user: { sub: string; tenant_id?: string };
}

@ApiTags('Conversations')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('conversations')
@UseGuards(SupabaseGuard, RolesGuard, ConversationGroupSessionGuard)
@SkipRoles() // Any authenticated participant can manage membership
export class ConversationParticipantsController {
  constructor(private readonly participants: ConversationParticipantsService) {}

  @Post(':id/participants')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Add participants to a conversation' })
  @ApiParam({ name: 'id', format: 'uuid' })
  addParticipants(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddParticipantsDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.participants.addParticipants(
      id,
      dto.userIds,
      req.user.sub,
      requireTenantId(req.user.tenant_id),
    );
  }

  @Delete(':id/participants/:userId')
  @ApiOperation({ summary: 'Remove a participant from a conversation' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiParam({ name: 'userId', format: 'uuid' })
  removeParticipant(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.participants.removeParticipant(
      id,
      userId,
      req.user.sub,
      requireTenantId(req.user.tenant_id),
    );
  }
}
