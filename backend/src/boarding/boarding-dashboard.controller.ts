import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { BOARDING_WARDEN_DASHBOARD_ROLES } from './boarding-welfare.access';
import { BoardingApiController } from './boarding-api-controller.decorator';
import { getDormitoryDashboard } from './boarding-dormitory-dashboard.helper';
import {
  type BoardingRequest,
  boardingRequestScope,
} from './boarding-request-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { BoardingDormitoryDashboardView } from './dto/boarding-residence-response.dto';

@BoardingApiController()
@Controller('boarding')
@UseGuards(SupabaseGuard, RolesGuard)
export class BoardingDashboardController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('dormitories/:id/dashboard')
  @Roles(...BOARDING_WARDEN_DASHBOARD_ROLES)
  @ApiOperation({
    summary:
      'Dormitory dashboard: counts and statuses only, no welfare, health or conduct fields',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 200,
    type: BoardingDormitoryDashboardView,
    description: 'Dormitory dashboard counts',
  })
  @ApiResponse({ status: 404, description: 'Dormitory not in actor scope' })
  dashboard(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: BoardingRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return getDormitoryDashboard(
      this.prisma,
      tenantId,
      id,
      boardingRequestScope(req),
    );
  }
}
