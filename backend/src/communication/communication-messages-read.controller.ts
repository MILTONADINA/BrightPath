import {
  Controller,
  Get,
  Query,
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
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import type { AuthenticatedRequest } from '../types/express';
import { CommMessagesQueryDto } from './dto/comm-messages.dto';

@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@Controller('communication')
@UseGuards(SupabaseGuard, RolesGuard)
export class CommunicationMessagesReadController {
  constructor(private readonly communicationService: CommunicationService) {}

  // ============ MESSAGES (READ) ============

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
}
