import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import { CommunicationService } from './communication.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { AuthenticatedRequest } from '../types/express';

// ============================================================================
// DTOs
// ============================================================================

interface MessagesQueryDto {
  type?: string;
  status?: 'read' | 'unread';
  limit?: number;
  offset?: number;
}

interface CreateMessageDto {
  recipient_id: string;
  subject: string;
  body: string;
  priority?: 'low' | 'normal' | 'high';
}

interface UpdateMessageDto {
  subject?: string;
  body?: string;
}

interface AnnouncementsQueryDto {
  type?: string;
  target_audience?: string;
  classId?: string;
  limit?: number;
}

interface CreateAnnouncementDto {
  title: string;
  content: string;
  target_audience?: 'all' | 'students' | 'parents' | 'teachers';
  class_id?: string;
  priority?: 'low' | 'normal' | 'high';
  expires_at?: string;
}

interface UpdateAnnouncementDto {
  title?: string;
  content?: string;
  is_active?: boolean;
}

interface CreateBroadcastDto {
  message: string;
  recipient_type: string;
  filter_ids?: string[];
}

@Controller('communication')
@UseGuards(SupabaseGuard, RolesGuard)
export class CommunicationController {
  constructor(private readonly communicationService: CommunicationService) {}

  @Get('messages')
  async getMessages(
    @Request() req: AuthenticatedRequest,
    @Query() query: MessagesQueryDto,
  ) {
    const tenantId = req.user?.tenant_id || '';
    const userId = req.user?.sub || req.user?.userId || '';
    return this.communicationService.getMessages(tenantId, userId, query);
  }

  @Post('messages')
  async sendMessage(
    @Request() req: AuthenticatedRequest,
    @Body() createMessageDto: CreateMessageDto,
  ) {
    const tenantId = req.user?.tenant_id || '';
    const senderId = req.user?.sub || req.user?.userId || '';
    return this.communicationService.sendMessage({
      ...createMessageDto,
      tenant_id: tenantId,
      sender_id: senderId,
    });
  }

  @Get('messages/:id')
  async getMessage(
    @Request() req: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    const tenantId = req.user?.tenant_id || '';
    const userId = req.user?.sub || req.user?.userId || '';
    return this.communicationService.getMessage(id, tenantId, userId);
  }

  @Patch('messages/:id')
  async updateMessage(
    @Request() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() updateMessageDto: UpdateMessageDto,
  ) {
    const tenantId = req.user?.tenant_id || '';
    const userId = req.user?.sub || req.user?.userId || '';
    return this.communicationService.updateMessage(
      id,
      updateMessageDto,
      tenantId,
      userId,
    );
  }

  @Delete('messages/:id')
  async deleteMessage(
    @Request() req: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    const tenantId = req.user?.tenant_id || '';
    const userId = req.user?.sub || req.user?.userId || '';
    return this.communicationService.deleteMessage(id, tenantId, userId);
  }

  @Get('announcements')
  async getAnnouncements(
    @Request() req: AuthenticatedRequest,
    @Query() query: AnnouncementsQueryDto,
  ) {
    const tenantId = req.user?.tenant_id || '';
    return this.communicationService.getAnnouncements(tenantId, query);
  }

  @Post('announcements')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  async createAnnouncement(
    @Request() req: AuthenticatedRequest,
    @Body() createAnnouncementDto: CreateAnnouncementDto,
  ) {
    const tenantId = req.user?.tenant_id || '';
    const createdBy = req.user?.sub || req.user?.userId || '';
    return this.communicationService.createAnnouncement({
      ...createAnnouncementDto,
      tenant_id: tenantId,
      created_by: createdBy,
    });
  }

  @Get('announcements/:id')
  async getAnnouncement(
    @Request() req: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    const tenantId = req.user?.tenant_id || '';
    return this.communicationService.getAnnouncement(id, tenantId);
  }

  @Patch('announcements/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  async updateAnnouncement(
    @Request() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() updateAnnouncementDto: UpdateAnnouncementDto,
  ) {
    const tenantId = req.user?.tenant_id || '';
    return this.communicationService.updateAnnouncement(
      id,
      updateAnnouncementDto,
      tenantId,
    );
  }

  @Delete('announcements/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  async deleteAnnouncement(
    @Request() req: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    const tenantId = req.user?.tenant_id || '';
    return this.communicationService.deleteAnnouncement(id, tenantId);
  }

  @Get('notifications')
  async getNotifications(@Request() req: AuthenticatedRequest) {
    const userId = req.user?.sub || req.user?.userId || '';
    return this.communicationService.getNotifications(userId);
  }

  @Post('notifications/mark-read')
  async markNotificationsRead(
    @Request() req: AuthenticatedRequest,
    @Body() body: { ids: string[] },
  ) {
    const userId = req.user?.sub || req.user?.userId || '';
    return this.communicationService.markNotificationsRead(body.ids, userId);
  }

  @Post('broadcasts')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  sendBroadcast(
    @Request() req: AuthenticatedRequest,
    @Body() createBroadcastDto: CreateBroadcastDto,
  ) {
    const tenantId = req.user?.tenant_id || '';
    const senderId = req.user?.sub || req.user?.userId || '';
    return this.communicationService.sendBroadcast({
      tenant_id: tenantId,
      sender_id: senderId,
      message: createBroadcastDto.message,
      recipient_type: createBroadcastDto.recipient_type,
      filter_ids: createBroadcastDto.filter_ids,
    });
  }

  @Get('broadcasts')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  async getBroadcasts(@Request() req: AuthenticatedRequest) {
    const tenantId = req.user?.tenant_id || '';
    return this.communicationService.getBroadcasts(tenantId);
  }
}
