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

@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@Controller('communication')
@UseGuards(SupabaseGuard, RolesGuard)
export class CommunicationController {
  constructor(private readonly communicationService: CommunicationService) {}

  // ============ MESSAGES ============

  @Get('messages')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.PARENT,
    UserRole.STUDENT,
    UserRole.HOD,
  )
  @ApiOperation({
    summary: 'List messages for the current user with optional filters',
  })
  @ApiResponse({ status: 200, description: 'Paginated message list' })
  async getMessages(
    @Request() req: AuthenticatedRequest,
    @Query() query: CommMessagesQueryDto,
    @Query() pagination: PaginationQueryDto,
  ) {
    const tenantId = req.user?.tenant_id || '';
    const userId = req.user?.sub || req.user?.userId || '';
    return this.communicationService.getMessages(
      tenantId,
      userId,
      query,
      pagination.page ?? 1,
      pagination.limit ?? 25,
    );
  }

  @Post('messages')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.PARENT,
    UserRole.HOD,
  )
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
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.PARENT,
    UserRole.STUDENT,
    UserRole.HOD,
  )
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
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.PARENT,
    UserRole.HOD,
  )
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
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.PARENT,
    UserRole.HOD,
  )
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
}
