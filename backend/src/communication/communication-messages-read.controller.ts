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
  ApiOkResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { CommunicationService } from './communication.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { AuthenticatedRequest } from '../types/express';
import { CommMessagesQueryDto } from './dto/comm-messages.dto';
import { CommMessageListResponseDto } from './dto/comm-message-list.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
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
  @ApiOkResponse({
    description: 'Caller-scoped paginated mailbox page',
    type: CommMessageListResponseDto,
  })
  async getMessages(
    @Request() req: AuthenticatedRequest,
    @Query() query: CommMessagesQueryDto,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const userId = requireActorId(req.user?.sub || req.user?.userId);
    return this.communicationService.getMessages(tenantId, userId, query);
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
    const tenantId = requireTenantId(req.user?.tenant_id);
    const userId = requireActorId(req.user?.sub || req.user?.userId);
    return this.communicationService.getMessage(id, tenantId, userId);
  }
}
