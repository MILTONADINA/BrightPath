import { Controller, Get, UseGuards, Request } from '@nestjs/common';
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
    return this.service.unreadCount(req.user.sub);
  }

  @Get('parent-teacher')
  @ApiOperation({ summary: 'List parent-teacher conversations for the caller' })
  @ApiResponse({ status: 200, description: 'Conversation list' })
  async listParentTeacher(
    @Request() req: AuthenticatedRequest,
  ): Promise<ParentTeacherConversation[]> {
    return this.service.listParentTeacher(req.user.sub);
  }
}
