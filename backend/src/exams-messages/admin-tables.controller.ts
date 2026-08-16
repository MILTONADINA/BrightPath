import {
  BadRequestException,
  Controller,
  Get,
  Param,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AdminTablesService, AdminTableResponse } from './admin-tables.service';
import { AdminTablesQueryDto } from './dto/admin-tables-query.dto';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

/**
 * Platform database browser. Global access is deliberately limited to a
 * redacted tenant registry; all other tables require an authorized tenant
 * context and remain tenant-scoped in AdminTablesService.
 */
@ApiTags('Admin DB Browser')
@ApiBearerAuth('supabase-jwt')
@Controller('admin/tables')
@UseGuards(SupabaseGuard, RolesGuard)
export class AdminTablesController {
  constructor(private readonly adminTables: AdminTablesService) {}

  @Get(':table')
  @Roles(UserRole.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Browse a safely scoped platform table' })
  @ApiResponse({ status: 200, description: 'Paginated rows + total count' })
  @ApiResponse({ status: 400, description: 'Table is not browsable' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  getTable(
    @Param('table') table: string,
    @Query() query: AdminTablesQueryDto,
    @Request() req: AuthenticatedRequest,
  ): Promise<AdminTableResponse> {
    if (table === 'tenants') {
      return this.adminTables.getPlatformTenants(query);
    }
    if (!req.tenantId) {
      throw new BadRequestException(
        'A selected tenant context is required for this table',
      );
    }
    return this.adminTables.getTable(req.tenantId, table, query);
  }
}
