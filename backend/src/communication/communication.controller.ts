import {
  Controller,
  Post,
  Patch,
  Delete,
  Body,
  Param,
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
import type { AuthenticatedRequest } from '../types/express';
import {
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
