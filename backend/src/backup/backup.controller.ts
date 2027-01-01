import { Controller, Get, Post, Body, UseGuards, Req } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
} from '@nestjs/swagger';
import { BackupService } from './backup.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RestoreBackupDto } from './dto/restore-backup.dto';
import { BackupRestoreResultDto } from './dto/backup-restore-result.dto';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { requireRestoreIdempotencyKey } from './backup-restore-hardening.helper';
import { BackupOperation, BackupProfileGuard } from './backup-profile.guard';
import { SchoolDataExport } from '../common/decorators/school-data-export.decorator';

/**
 * Feature 81 FR-003: provisional per-route limit for the bulk export and the
 * destructive restore (SECURITY_SPEC 1.2 values are provisional until the
 * release profile calibrates them, LB-34).
 */
const BACKUP_CEREMONY_THROTTLE = { long: { ttl: 3_600_000, limit: 3 } };

@ApiTags('Backup')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@ApiNotFoundResponse({
  description:
    'RELEASE.OPERATION.DISABLED: not admitted by the release profile (O-81-1; FIRST_SCHOOL_PORTAL_V1 admits no /backup operation)',
})
@Controller('backup')
// FR-003 O-81-1: release admission runs before roles and any service call.
@UseGuards(SupabaseGuard, BackupProfileGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
export class BackupController {
  constructor(private readonly backupService: BackupService) {}

  @Get('status')
  @BackupOperation('backup.status')
  @ApiOperation({ summary: 'Get backup status for the tenant' })
  @ApiResponse({
    status: 200,
    description: 'Backup status with last backup time and estimated size',
  })
  getStatus(@Req() req: RoleScopedRequest) {
    assertTenantWideOrganizationScope(req.organizationScope);
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.backupService.getStatus(tenantId);
  }

  @Post('export')
  @SchoolDataExport()
  @BackupOperation('backup.export')
  @Throttle(BACKUP_CEREMONY_THROTTLE)
  @ApiOperation({ summary: 'Export all tenant data as JSON' })
  @ApiResponse({ status: 201, description: 'Exported tenant data' })
  exportData(@Req() req: RoleScopedRequest) {
    assertTenantWideOrganizationScope(req.organizationScope);
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.backupService.exportData(tenantId);
  }

  @Post('restore')
  @BackupOperation('backup.restore')
  @ApiOperation({ summary: 'Restore tenant data from a JSON backup' })
  @ApiResponse({
    status: 201,
    description:
      'Data restored; reports effects not undone and the post-restore reconciliation (RECONCILED / INDETERMINATE, never re-issued)',
    type: BackupRestoreResultDto,
  })
  @ApiResponse({ status: 400, description: 'Invalid backup format' })
  @ApiResponse({ status: 409, description: 'Idempotency-Key reused' })
  @Throttle(BACKUP_CEREMONY_THROTTLE)
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  restoreData(
    @Body() dto: RestoreBackupDto,
    @Req() req: RoleScopedRequest,
  ): Promise<BackupRestoreResultDto> {
    // INV-CONTRACT-032: read the key from the request, not @Headers(), so the
    // OpenAPI document advertises one case-insensitive Idempotency-Key header
    // (the @ApiHeader above) instead of three separately required headers.
    const idempotencyKey = headerValue(req.headers?.['idempotency-key']);
    const legacyKey = headerValue(req.headers?.['x-idempotency-key']);
    assertTenantWideOrganizationScope(req.organizationScope);
    const tenantId = requireTenantId(req.user?.tenant_id);
    // FR-003: refused before any work without an Idempotency-Key; replay and
    // payload conflict are answered by the global IdempotencyInterceptor.
    requireRestoreIdempotencyKey(idempotencyKey, legacyKey);
    return this.backupService.restoreData(tenantId, dto);
  }
}

function headerValue(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}
