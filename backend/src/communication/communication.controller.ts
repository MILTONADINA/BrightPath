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
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { CommunicationService } from './communication.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import type { AuthenticatedRequest } from '../types/express';
import {
  CommMessagesQueryDto,
  CommCreateMessageDto,
  CommUpdateMessageDto,
} from './dto/comm-messages.dto';
import {
  CommAnnouncementsQueryDto,
  CommCreateAnnouncementDto,
  CommUpdateAnnouncementDto,
} from './dto/comm-announcements.dto';
import { CommCreateBroadcastDto } from './dto/comm-broadcast.dto';
import { MarkNotificationsReadDto } from './dto/comm-notifications.dto';

@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@Controller('communication')
@UseGuards(SupabaseGuard, RolesGuard)
export class CommunicationController {
  constructor(private readonly communicationService: CommunicationService) {}

  // ============ MESSAGES ============

  @Get('messages')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.PARENT, UserRole.STUDENT, UserRole.HOD)
  @ApiOperation({ summary: 'List messages for the current user with optional filters' })
  @ApiResponse({ status: 200, description: 'Paginated message list' })
  async getMessages(
    @Request() req: AuthenticatedRequest,
    @Query() query: CommMessagesQueryDto,
    @Query() pagination: PaginationQueryDto,
  ) {
    const tenantId = req.user?.tenant_id || '';
    const userId = req.user?.sub || req.user?.userId || '';
    return this.communicationService.getMessages(tenantId, userId, query, pagination.page ?? 1, pagination.limit ?? 25);
  }

  @Post('messages')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.PARENT, UserRole.HOD)
  @ApiOperation({ summary: 'Send a direct message to another user' })
  @ApiResponse({ status: 201, description: 'Message sent' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 404, description: 'Recipient not found' })
  async sendMessage(
    @Request() req: AuthenticatedRequest,
    @Body() dto: CommCreateMessageDto,
  ) {
    const tenantId = req.user?.tenant_id || '';
    const senderId = req.user?.sub || req.user?.userId || '';
    return this.communicationService.sendMessage({
      ...dto,
      tenant_id: tenantId,
      sender_id: senderId,
    });
  }

  @Get('messages/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.PARENT, UserRole.STUDENT, UserRole.HOD)
  @ApiOperation({ summary: 'Get a single message by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Message details with thread' })
  @ApiResponse({ status: 404, description: 'Message not found' })
  async getMessage(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const tenantId = req.user?.tenant_id || '';
    const userId = req.user?.sub || req.user?.userId || '';
    return this.communicationService.getMessage(id, tenantId, userId);
  }

  @Patch('messages/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.PARENT, UserRole.HOD)
  @ApiOperation({ summary: 'Update a message (subject or body)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Message updated' })
  async updateMessage(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CommUpdateMessageDto,
  ) {
    const tenantId = req.user?.tenant_id || '';
    const userId = req.user?.sub || req.user?.userId || '';
    return this.communicationService.updateMessage(id, dto, tenantId, userId);
  }

  @Delete('messages/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.PARENT, UserRole.HOD)
  @ApiOperation({ summary: 'Delete a message' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Message deleted' })
  async deleteMessage(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const tenantId = req.user?.tenant_id || '';
    const userId = req.user?.sub || req.user?.userId || '';
    return this.communicationService.deleteMessage(id, tenantId, userId);
  }

  // ============ ANNOUNCEMENTS ============

  @Get('announcements')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.PARENT, UserRole.STUDENT, UserRole.HOD)
  @ApiOperation({ summary: 'List announcements with optional filters' })
  @ApiResponse({ status: 200, description: 'Announcement list' })
  async getAnnouncements(
    @Request() req: AuthenticatedRequest,
    @Query() query: CommAnnouncementsQueryDto,
    @Query() pagination: PaginationQueryDto,
  ) {
    const tenantId = req.user?.tenant_id || '';
    return this.communicationService.getAnnouncements(tenantId, query, pagination.page ?? 1, pagination.limit ?? 25);
  }

  @Post('announcements')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Create a new announcement' })
  @ApiResponse({ status: 201, description: 'Announcement created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  async createAnnouncement(
    @Request() req: AuthenticatedRequest,
    @Body() dto: CommCreateAnnouncementDto,
  ) {
    const tenantId = req.user?.tenant_id || '';
    const createdBy = req.user?.sub || req.user?.userId || '';
    return this.communicationService.createAnnouncement({
      ...dto,
      tenant_id: tenantId,
      created_by: createdBy,
    });
  }

  @Get('announcements/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.PARENT, UserRole.STUDENT, UserRole.HOD)
  @ApiOperation({ summary: 'Get a single announcement by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Announcement details' })
  @ApiResponse({ status: 404, description: 'Announcement not found' })
  async getAnnouncement(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const tenantId = req.user?.tenant_id || '';
    return this.communicationService.getAnnouncement(id, tenantId);
  }

  @Patch('announcements/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update an announcement' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Announcement updated' })
  async updateAnnouncement(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CommUpdateAnnouncementDto,
  ) {
    const tenantId = req.user?.tenant_id || '';
    return this.communicationService.updateAnnouncement(id, dto, tenantId);
  }

  @Delete('announcements/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Delete an announcement' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Announcement deleted' })
  async deleteAnnouncement(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const tenantId = req.user?.tenant_id || '';
    return this.communicationService.deleteAnnouncement(id, tenantId);
  }

  // ============ NOTIFICATIONS ============

  @Get('notifications')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.PARENT, UserRole.STUDENT, UserRole.HOD)
  @ApiOperation({ summary: 'Get notifications for the current user' })
  @ApiResponse({ status: 200, description: 'Notification list' })
  async getNotifications(@Request() req: AuthenticatedRequest) {
    const userId = req.user?.sub || req.user?.userId || '';
    const tenantId = req.user?.tenant_id || '';
    return this.communicationService.getNotifications(userId, tenantId);
  }

  @Post('notifications/mark-read')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.PARENT, UserRole.STUDENT, UserRole.HOD)
  @ApiOperation({ summary: 'Mark notifications as read' })
  @ApiResponse({ status: 200, description: 'Notifications marked as read' })
  async markNotificationsRead(
    @Request() req: AuthenticatedRequest,
    @Body() dto: MarkNotificationsReadDto,
  ) {
    const userId = req.user?.sub || req.user?.userId || '';
    const tenantId = req.user?.tenant_id || '';
    return this.communicationService.markNotificationsRead(dto.ids, userId, tenantId);
  }

  // ============ BROADCASTS ============

  @Post('broadcasts')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Send a broadcast message to a group (all parents, all teachers, etc.)' })
  @ApiResponse({ status: 201, description: 'Broadcast sent' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  sendBroadcast(
    @Request() req: AuthenticatedRequest,
    @Body() dto: CommCreateBroadcastDto,
  ) {
    const tenantId = req.user?.tenant_id || '';
    const senderId = req.user?.sub || req.user?.userId || '';
    return this.communicationService.sendBroadcast({
      tenant_id: tenantId,
      sender_id: senderId,
      message: dto.message,
      recipient_type: dto.recipient_type,
      filter_ids: dto.filter_ids,
    });
  }

  @Get('broadcasts')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'List sent broadcasts' })
  @ApiResponse({ status: 200, description: 'Broadcast history' })
  async getBroadcasts(@Request() req: AuthenticatedRequest) {
    const tenantId = req.user?.tenant_id || '';
    return this.communicationService.getBroadcasts(tenantId);
  }
}
