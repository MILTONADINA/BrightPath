import { Controller, Get, Query, UseGuards, Req } from '@nestjs/common';
import { BoardingApiController } from './boarding-api-controller.decorator';
import { ApiOperation, ApiResponse, ApiQuery } from '@nestjs/swagger';
import { BoardingHostelsService } from './boarding-hostels.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  type BoardingRequest,
  boardingRequestScope,
} from './boarding-request-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { BoardingTertiaryAccommodationUnavailableGuard } from './boarding-owner-boundary.guard';

/**
 * BoardingHostelsController — university hostels listing (tertiary boarding).
 */
@BoardingApiController()
@Controller('boarding')
@UseGuards(SupabaseGuard, RolesGuard)
export class BoardingHostelsController {
  constructor(private readonly service: BoardingHostelsService) {}

  @Get('hostels')
  @UseGuards(BoardingTertiaryAccommodationUnavailableGuard)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List university hostels with optional filters' })
  @ApiQuery({ name: 'type', required: false })
  @ApiQuery({ name: 'status', required: false, enum: ['active', 'inactive'] })
  @ApiResponse({ status: 200, description: 'List of university hostels' })
  findAll(
    @Req() req: BoardingRequest,
    @Query('type') type?: string,
    @Query('status') status?: string,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.service.findAll(
      tenantId,
      { type, status },
      boardingRequestScope(req),
    );
  }
}
