import {
  Controller,
  Get,
  Delete,
  Query,
  UseGuards,
  Logger,
  ForbiddenException,
  InternalServerErrorException,
} from '@nestjs/common';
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
  @ApiResponse({ status: 200, description: 'Import history logs returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.PLATFORM_ADMIN)
  async getImportHistory(
    @CurrentUser() user: { userId?: string; tenant_id?: string },
    @Query('limit') limit?: string,
  ) {
    try {
      // req.user is populated by SupabaseStrategy.validate, which returns the
      // tenant under the snake_case `tenant_id` key (NOT camelCase). When the
      // token carries no tenant, refuse (403) rather than querying '' so a
      // misconfigured token can't silently read cross-tenant or empty data.
      const tenantId = requireTenantId(user.tenant_id);
      // Clamp the client-supplied limit to a safe range (1-100) to prevent
      // unbounded result sets. Falls back to 10 when absent or unparseable.
      const parsed = limit ? parseInt(limit, 10) : 10;
      const take = Math.min(
        Math.max(1, Number.isNaN(parsed) ? 10 : parsed),
        100,
      );

      // Query import_logs or audit_logs for import events
      const logs = await this.prisma.audit_logs.findMany({
        where: {
          tenant_id: tenantId,
          action: { contains: 'import' },
        },
        take: take,
        orderBy: { created_at: 'desc' },
      });
      return logs;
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

  /**
   * [DEV ONLY] Clean up test data for the current tenant.
   * Only available in non-production environments.
   */
  @Delete('test-data/cleanup')
  @ApiOperation({ summary: 'Clean up test data (non-production only)' })
  @ApiResponse({ status: 200, description: 'Test data cleaned up' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  @Roles(UserRole.ADMIN, UserRole.PLATFORM_ADMIN)
  async cleanupTestData(
    @CurrentUser() user: { userId?: string; tenant_id?: string },
  ) {
    const env = process.env.NODE_ENV;
    if (env !== 'development' && env !== 'test') {
      // SG-29/BDB-12: env-gate refusal must be a 403, not 200+success:false.
      throw new ForbiddenException(
        'Test data cleanup is only available in development and test environments',
      );
    }

    // req.user carries the tenant as snake_case `tenant_id` (see
    // SupabaseStrategy.validate). Refuse an empty tenant so a misconfigured
    // token can't issue a destructive delete scoped to `tenant_id: ''`.
    const tenantId = requireTenantId(user.tenant_id);
    try {
      // Delete test data in reverse dependency order.
      // Intentional HARD delete (not BDB-3 soft delete): this is the
      // env-gated dev/test-only data purge — tombstones must not survive.
      await this.prisma.$transaction([
        this.prisma.grades.deleteMany({ where: { tenant_id: tenantId } }),
        this.prisma.attendance_entries.deleteMany({
          where: { tenant_id: tenantId },
        }),
        this.prisma.invoices.deleteMany({ where: { tenant_id: tenantId } }),
      ]);

      return { success: true, message: 'Test data cleaned up' };
    } catch (error) {
      // SG-29/BDB-12: surface as 500 via the global filter; log the detail
      // server-side instead of leaking String(error) to the client.
      this.logger.error(
        'cleanupTestData failed',
        error instanceof Error ? error.message : error,
      );
      throw new InternalServerErrorException('Test data cleanup failed');
    }
  }
}
