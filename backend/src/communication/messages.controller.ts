import {
  Controller,
  Get,
  Post,
  Delete,
  Patch,
  Body,
  Param,
  UseGuards,
  Request,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
  ApiResponse,
} from '@nestjs/swagger';
import { CreateMessageDto } from './dto/create-message.dto';
import { MessagesService } from './messages.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';

interface AuthenticatedRequest {
  user: {
    sub: string;
    tenant_id?: string;
  };
}

@ApiTags('Messages')
@ApiBearerAuth('supabase-jwt')
@Controller('communication/messages')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles() // Any authenticated user can send/read their own messages
export class MessagesController {
  constructor(private readonly messagesService: MessagesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a message' })
  create(@Body() data: CreateMessageDto, @Request() req: AuthenticatedRequest) {
    // SupabaseGuard populates req.user.sub with the authenticated user's ID
    const userId = req.user.sub;
    return this.messagesService.create(data, userId);
  }

  @Get()
  @ApiOperation({ summary: 'List all messages for the authenticated user' })
  findAll(@Request() req: AuthenticatedRequest) {
    // Return messages for the authenticated user (tenant-scoped)
    const tenantId = req.user.tenant_id ?? '';
    return this.messagesService.findAll(req.user.sub, tenantId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a message by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id ?? '';
    return this.messagesService.findOne(id, req.user.sub, tenantId);
  }

  @Patch(':id/read')
  @ApiOperation({
    summary: 'Mark a message as read for the authenticated user',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Message marked as read' })
  markAsRead(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id ?? '';
    return this.messagesService.markAsRead(id, req.user.sub, tenantId);
  }

  @Post(':id/read')
  @ApiOperation({
    summary: 'Mark a message as read (POST alias for inbox UI)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Message marked as read' })
  postMarkAsRead(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id ?? '';
    return this.messagesService.markAsRead(id, req.user.sub, tenantId);
  }

  @Post(':id/unread')
  @ApiOperation({ summary: 'Mark a message as unread for the current user' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Message marked as unread' })
  markAsUnread(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id ?? '';
    return this.messagesService.markAsUnread(id, req.user.sub, tenantId);
  }

  @Delete(':id')
  @ApiOperation({
    summary:
      'Soft delete a message (sender deletes for all, recipient for self)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Message deleted' })
  delete(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id ?? '';
    return this.messagesService.delete(id, req.user.sub, tenantId);
  }

  @Get(':id/thread')
  @ApiOperation({
    summary: 'Get a message thread (original message + all replies)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: 'Message thread with root and replies',
  })
  getThread(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id ?? '';
    return this.messagesService.getThread(id, req.user.sub, tenantId);
  }
}
