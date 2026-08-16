import {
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
 * AdminTablesController — admin DB browser. Returns paginated, tenant-scoped
 * rows for a whitelisted table. Admin-only.
 */
@ApiTags('Admin DB Browser')
@ApiBearerAuth('supabase-jwt')
@Controller('admin/tables')
@UseGuards(SupabaseGuard, RolesGuard)
export class AdminTablesController {
  constructor(private readonly adminTables: AdminTablesService) {}

  @Get(':table')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Browse a tenant-scoped table (paginated)' })
  @ApiResponse({ status: 200, description: 'Paginated rows + total count' })
  @ApiResponse({ status: 400, description: 'Table is not browsable' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  getTable(
    @Param('table') table: string,
    @Query() query: AdminTablesQueryDto,
    @Request() req: AuthenticatedRequest,
  ): Promise<AdminTableResponse> {
    return this.adminTables.getTable(req.tenantId ?? '', table, query);
  }
}
