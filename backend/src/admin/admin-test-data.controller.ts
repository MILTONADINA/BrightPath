import {
  Controller,
  Delete,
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
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { isExplicitDevelopmentOrTest } from '../common/runtime-environment';
import { TEST_DATA_CLEANUP_SUCCESS_SCHEMA } from './admin-test-data-openapi.helper';

/**
 * [DEV ONLY] Test data purge for the caller's tenant. INV-SEC-103: AdminModule
 * lists this controller only when ADMIN_TEST_DATA_CLEANUP_ENABLED=true in a
 * non-release-restricted development/test runtime (admin-test-data-config.helper);
 * otherwise the route does not exist (404). The handler check below is defence
 * in depth, not the control.
 */
@ApiTags('Admin')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('admin')
@UseGuards(SupabaseGuard, RolesGuard)
export class AdminTestDataController {
  private readonly logger = new Logger(AdminTestDataController.name);

  constructor(private readonly prisma: PrismaService) {}

  @Delete('test-data/cleanup')
  @ApiOperation({
    summary: 'Clean up test data (explicit dev/test only)',
    operationId: 'AdminController_cleanupTestData',
    deprecated: true,
  })
  @ApiResponse({
    status: 200,
    description: 'Test data cleaned up',
    schema: TEST_DATA_CLEANUP_SUCCESS_SCHEMA,
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  @ApiResponse({ status: 404, description: 'Not registered in this runtime' })
  @Roles(UserRole.ADMIN)
  async cleanupTestData(
    @CurrentUser() user: { userId?: string; tenant_id?: string },
  ) {
    if (!isExplicitDevelopmentOrTest()) {
      // SG-29/BDB-12: env-gate refusal must be a 403, not 200+success:false.
      throw new ForbiddenException(
        'Test data cleanup is only available in development and test environments',
      );
    }

    // req.user carries the tenant as snake_case `tenant_id` (see
    // SupabaseStrategy.validate). Refuse an empty tenant so a misconfigured
    // token can't issue a destructive delete scoped to `tenant_id: ''`.
    const tenantId = requireTenantId(user.tenant_id);
    // grade_revisions is an append-only ledger (20261107120000): its rows cannot be
    // deleted, and grades are RESTRICT-referenced by it. A tenant with revisions
    // therefore cannot be purged by this dev/test path. Refuse explicitly with a
    // domain error instead of letting the FK surface as a 500 (no tenant id logged).
    const revisionCount = await this.prisma.grade_revisions.count({
      where: { tenant_id: tenantId },
    });
    if (revisionCount > 0) {
      throw new DomainException(
        ErrorCode.GRADE_LOCKED,
        'Test data cleanup refused: this tenant has append-only grade revisions, which cannot be erased',
      );
    }
    try {
      // Delete test data in reverse dependency order, every delete predicated
      // on the caller's tenant. Intentional HARD delete (not BDB-3 soft
      // delete): dev/test-only purge, tombstones must not survive.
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
