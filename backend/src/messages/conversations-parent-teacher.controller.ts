import {
  Controller,
  Get,
  Post,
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
  ApiResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import {
  ConversationsParentTeacherService,
  ParentTeacherConversation,
} from './conversations-parent-teacher.service';
import { requireActorId } from '../common/require-actor-id';
import { ApiUuidParams } from '../common/api-uuid-params.decorator';

interface AuthenticatedRequest {
  user: { sub: string; tenant_id?: string };
}

@ApiTags('Conversations')
@ApiBearerAuth('supabase-jwt')
@Controller('conversations')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class ConversationsParentTeacherController {
  constructor(private readonly service: ConversationsParentTeacherService) {}

  @Get('parent-teacher/unread-count')
  @ApiOperation({ summary: 'Unread parent-teacher message count' })
  @ApiResponse({
    status: 200,
    description: 'Unread count',
    schema: { properties: { count: { type: 'number' } } },
  })
  async unreadCount(
    @Request() req: AuthenticatedRequest,
  ): Promise<{ count: number }> {
    return this.service.unreadCount(requireActorId(req.user?.sub));
  }

  @Get('available-teachers')
  @ApiOperation({
    summary: 'Relationship-authorized parent/educator recipients',
  })
  @ApiResponse({ status: 200, description: 'Recipient list' })
  async availableTeachers(@Request() req: AuthenticatedRequest) {
    return this.service.availableTeachers(requireActorId(req.user?.sub));
  }

  @Get('parent-teacher')
  @ApiOperation({ summary: 'List parent-teacher conversations for the caller' })
  @ApiResponse({ status: 200, description: 'Conversation list' })
  async listParentTeacher(
    @Request() req: AuthenticatedRequest,
  ): Promise<ParentTeacherConversation[]> {
    return this.service.listParentTeacher(requireActorId(req.user?.sub));
  }

  @Post('parent-teacher/:conversationId/read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark a parent-teacher thread as read' })
  @ApiUuidParams(['conversationId'], {
    status: 200,
    description: 'Thread marked as read',
  })
  async markRead(
    @Param('conversationId', ParseUUIDPipe) conversationId: string,
    @Request() req: AuthenticatedRequest,
  ): Promise<{ success: boolean }> {
    return this.service.markRead(requireActorId(req.user?.sub), conversationId);
  }

  @Post('parent-teacher/:conversationId/close')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Close a parent-teacher thread' })
  @ApiUuidParams(['conversationId'], {
    status: 200,
    description: 'Thread closed',
  })
  async closeConversation(
    @Param('conversationId', ParseUUIDPipe) conversationId: string,
    @Request() req: AuthenticatedRequest,
  ): Promise<{ success: boolean }> {
    return this.service.closeConversation(
      requireActorId(req.user?.sub),
      conversationId,
    );
  }
}
