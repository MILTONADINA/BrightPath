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
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { ItSupportService } from './it-support.service';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { CreateTicketDto } from './dto/create-ticket.dto';
import { UpdateTicketStatusDto } from './dto/update-ticket-status.dto';
import { ItTicketQueryDto } from './dto/it-ticket-query.dto';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';

@ApiTags('IT Support')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('it-support')
@UseGuards(SupabaseGuard, RolesGuard)
export class ItSupportController {
  constructor(private readonly itSupportService: ItSupportService) {}

  // ============================================
  // Stats
  // ============================================

  @Get('stats')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TECHNICIAN)
  @ApiOperation({ summary: 'Get IT support statistics' })
  async getStats(@Request() req: RoleScopedRequest) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.itSupportService.getStats(tenantId, req.organizationScope);
  }

  // ============================================
  // Tickets
  // ============================================

  @Get('tickets')
  @SkipRoles()
  @ApiOperation({ summary: 'List IT support tickets' })
  async findTickets(
    @Request() req: AuthenticatedRequest,
    @Query() query: ItTicketQueryDto,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const userId = requireActorId(req.user?.sub);
    return this.itSupportService.findTickets(tenantId, userId, query);
  }

  @Post('tickets')
  @SkipRoles() // Any authenticated user can create a support ticket
  @ApiOperation({ summary: 'Create an IT support ticket' })
  async createTicket(
    @Body() dto: CreateTicketDto,
    @Request() req: AuthenticatedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const userId = requireActorId(req.user?.sub);
    return this.itSupportService.createTicket(tenantId, userId, dto);
  }

  @Patch('tickets/:ticketId')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TECHNICIAN)
  @ApiOperation({ summary: 'Update ticket status' })
  async updateTicketStatus(
    @Param('ticketId', ParseUUIDPipe) ticketId: string,
    @Body() dto: UpdateTicketStatusDto,
    @Request() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.itSupportService.updateTicketStatus(
      ticketId,
      dto.status,
      tenantId,
      req.organizationScope,
    );
  }

  // ============================================
  // Devices
  // ============================================

  @Get('devices')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TECHNICIAN)
  @ApiOperation({ summary: 'List managed devices' })
  async findDevices(@Request() req: RoleScopedRequest) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.itSupportService.findDevices(tenantId, req.organizationScope);
  }
}
