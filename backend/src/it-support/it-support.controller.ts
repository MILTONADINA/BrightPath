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
  @ApiOperation({ summary: 'Get IT support statistics' })
  async getStats(@Request() req: AuthenticatedRequest) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.itSupportService.getStats(tenantId);
  }

  // ============================================
  // Tickets
  // ============================================

  @Get('tickets')
  @ApiOperation({ summary: 'List IT support tickets' })
  async findTickets(
    @Request() req: AuthenticatedRequest,
    @Query('limit') limit?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.itSupportService.findTickets(tenantId, Number(limit) || 30);
  }

  @Post('tickets')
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
  @ApiOperation({ summary: 'List managed devices' })
  async findDevices(@Request() req: AuthenticatedRequest) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.itSupportService.findDevices(tenantId);
  }
}
