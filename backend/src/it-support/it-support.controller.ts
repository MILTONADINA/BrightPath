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
} from '@nestjs/common';
import { ItSupportService } from './it-support.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

interface AuthenticatedRequest {
  user?: { sub?: string; tenant_id?: string };
}

@Controller('it-support')
@UseGuards(SupabaseGuard, RolesGuard)
export class ItSupportController {
  constructor(private readonly itSupportService: ItSupportService) {}

  // ============================================
  // Stats
  // ============================================

  @Get('stats')
  async getStats(@Request() req: AuthenticatedRequest) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.itSupportService.getStats(tenantId);
  }

  // ============================================
  // Tickets
  // ============================================

  @Get('tickets')
  async findTickets(
    @Request() req: AuthenticatedRequest,
    @Query('limit') limit?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.itSupportService.findTickets(tenantId, Number(limit) || 30);
  }

  @Post('tickets')
  async createTicket(
    @Body()
    body: {
      title: string;
      description?: string;
      category: string;
      priority: 'low' | 'normal' | 'high' | 'critical';
      requested_by?: string;
    },
    @Request() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    const userId = req.user?.sub ?? '';
    return this.itSupportService.createTicket(tenantId, userId, body);
  }

  @Patch('tickets/:ticketId')
  async updateTicketStatus(
    @Param('ticketId') ticketId: string,
    @Body() body: { status: string },
  ) {
    return this.itSupportService.updateTicketStatus(ticketId, body.status);
  }

  // ============================================
  // Devices
  // ============================================

  @Get('devices')
  async findDevices(@Request() req: AuthenticatedRequest) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.itSupportService.findDevices(tenantId);
  }
}
