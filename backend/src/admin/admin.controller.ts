import { Controller, Get, Query, UseGuards, Logger } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { CurrentUser } from '../auth/current-user.decorator';
import { requireTenantId } from '../common/require-tenant-id';
import { ImportHistoryQueryDto } from './dto/import-history-query.dto';
import { ImportHistoryItemDto } from './dto/import-history-item.dto';
import { loadImportHistoryPage } from './import-history.helper';

/**
 * Admin Controller
 * Handles admin-specific operations: import history, test data management.
 */
@ApiTags('Admin')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('admin')
@UseGuards(SupabaseGuard, RolesGuard)
export class AdminController {
  private readonly logger = new Logger(AdminController.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Get import history for the current tenant.
   * Used by admin dashboard to show import logs.
   */
  @Get('import-history')
  @ApiOperation({ summary: 'Get import history for the current tenant' })
  @ApiResponse({
    status: 200,
    description: 'Import history page returned',
    type: [ImportHistoryItemDto],
  })
  @ApiResponse({ status: 400, description: 'Invalid page or limit' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN)
  async getImportHistory(
    @CurrentUser() user: { userId?: string; tenant_id?: string },
    @Query() query: ImportHistoryQueryDto = new ImportHistoryQueryDto(),
  ) {
    try {
      // req.user is populated by SupabaseStrategy.validate, which returns the
      // tenant under the snake_case `tenant_id` key (NOT camelCase). When the
      // token carries no tenant, refuse (403) rather than querying '' so a
      // misconfigured token can't silently read cross-tenant or empty data.
      const tenantId = requireTenantId(user.tenant_id);
      // page/limit are validated by ImportHistoryQueryDto (limit 1-100, 400 when
      // out of range); the reader itself is the one import-history producer shape.
      return await loadImportHistoryPage(this.prisma, tenantId, query);
    } catch (error) {
      this.logger.error(
        'getImportHistory failed',
        error instanceof Error ? error.message : error,
      );
      // INV-TRUTH-001: a failed database read is not an empty import history;
      // rethrow so the global exception filter emits an error response instead
      // of laundering the outage into a legitimate-looking HTTP 200 `[]`.
      throw error;
    }
  }
}
