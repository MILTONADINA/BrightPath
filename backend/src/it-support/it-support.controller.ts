import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { ItSupportService } from './it-support.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { CreateTicketDto } from './dto/create-ticket.dto';
import { UpdateTicketStatusDto } from './dto/update-ticket-status.dto';

interface AuthenticatedRequest {
  user?: { sub?: string; tenant_id?: string };
}

@ApiTags('IT Support')
@ApiBearerAuth('supabase-jwt')
@Controller('it-support')
@UseGuards(SupabaseGuard, RolesGuard)
export class ItSupportController {
  constructor(private readonly itSupportService: ItSupportService) {}

  // ============================================
  // Stats
  // ============================================

  @ApiOperation({ summary: 'Get IT support statistics' })
  @ApiResponse({ status: 200, description: 'Get IT support statistics' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get('stats')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get IT support statistics' })
  async getStats(@Request() req: AuthenticatedRequest) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.itSupportService.getStats(tenantId);
  }

  // ============================================
  // Tickets
  // ============================================

  @Get('tickets')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List IT support tickets' })
  async findTickets(
    @Request() req: AuthenticatedRequest,
    @Query('limit') limit?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.itSupportService.findTickets(tenantId, Number(limit) || 30);
  }

  @Post('tickets')
  @SkipRoles() // Any authenticated user can create a support ticket
  @ApiOperation({ summary: 'Create an IT support ticket' })
  async createTicket(
    @Body() dto: CreateTicketDto,
    @Request() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    const userId = req.user?.sub ?? '';
    return this.itSupportService.createTicket(tenantId, userId, dto);
  }

  @Patch('tickets/:ticketId')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update ticket status' })
  async updateTicketStatus(
    @Param('ticketId', ParseUUIDPipe) ticketId: string,
    @Body() dto: UpdateTicketStatusDto,
    @Request() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.itSupportService.updateTicketStatus(ticketId, dto.status, tenantId);
  }

  // ============================================
  // Devices
  // ============================================

  @Get('devices')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'List managed devices' })
  async findDevices(@Request() req: AuthenticatedRequest) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.itSupportService.findDevices(tenantId);
  }
}
