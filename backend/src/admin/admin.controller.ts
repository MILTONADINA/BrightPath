import {
  Controller,
  Get,
  Delete,
  Query,
  Req,
  UseGuards,
  Logger,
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
import type { RoleScopedRequest } from '../auth/roles.guard';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { ImportHistoryQueryDto } from './dto/import-history-query.dto';
import {
  ImportHistoryPageDto,
  TestDataCleanupResponseDto,
} from './dto/import-history-response.dto';
import { loadImportHistoryPage } from './import-history-page.helper';
import { cleanupTenantTestData } from './admin-test-data-cleanup.helper';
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
   * Get import history for the current tenant (LIVE_KEYSET, newest first).
   * `audit_logs` has no organization column, so a school-scoped admin row
   * cannot be narrowed to its school: the route is tenant-wide only
   * (INV-TENANCY-002), exactly like cleanupTestData.
   */
  @Get('import-history')
  @ApiOperation({
    summary: 'Get import history for the current tenant (keyset paged)',
  })
  @ApiResponse({
    status: 200,
    description: 'Import history page returned',
    type: ImportHistoryPageDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid limit, malformed cursor or unknown query parameter',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - no tenant context or not tenant-wide authority',
  })
  @ApiResponse({ status: 500, description: 'Import history read failed' })
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.PLATFORM_ADMIN)
  async getImportHistory(
    @CurrentUser() user: { userId?: string; tenant_id?: string },
    @Req() req: RoleScopedRequest,
    @Query() query: ImportHistoryQueryDto,
  ) {
    // Gate before any read: a missing tenant is a 403 (never `[]`), and a
    // school-A admin row must not read every school's rows (incl. IP/UA).
    assertTenantWideOrganizationScope(
      req.organizationScope,
      'Tenant-wide authority is required for import history',
    );
    try {
      return await loadImportHistoryPage(
        this.prisma,
        requireTenantId(user.tenant_id),
        query,
      );
    } catch (error) {
      this.logger.error(
        'getImportHistory failed',
        error instanceof Error ? error.message : error,
      );
      // INV-TRUTH-001: a failed read is not an empty history; rethrow.
      throw error;
    }
  }

  /**
   * [DEV ONLY] Clean up test data for the current tenant.
   * Only available in non-production environments.
   */
  @Delete('test-data/cleanup')
  @ApiOperation({ summary: 'Clean up test data (non-production only)' })
  @ApiResponse({
    status: 200,
    description: 'Test data cleaned up',
    type: TestDataCleanupResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description:
      'Forbidden - production environment, no tenant context, or not tenant-wide authority',
  })
  @ApiResponse({ status: 500, description: 'Test data cleanup failed' })
  @Roles(UserRole.ADMIN, UserRole.PLATFORM_ADMIN)
  async cleanupTestData(
    @CurrentUser() user: { userId?: string; tenant_id?: string },
    @Req() req: RoleScopedRequest,
  ) {
    return cleanupTenantTestData(
      this.prisma,
      requireTenantId(user.tenant_id),
      req.organizationScope,
    );
  }
}
