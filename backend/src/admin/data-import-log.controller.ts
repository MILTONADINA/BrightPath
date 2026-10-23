import {
  Controller,
  Post,
  Body,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { ImportLogDto } from './dto/import-log.dto';
import { ImportHistoryEntryDto } from './dto/import-history-response.dto';
import {
  IMPORT_AUDIT_ACTION_PREFIX,
  IMPORT_AUDIT_RESOURCE_TYPE,
} from './import-history-page.helper';
import {
  canonicalImportOutcome,
  createImportAuditOnce,
} from './import-audit-write.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { QUEUE_NAMES } from '../queues/queue.constants';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

/**
 * Records the outcome of a bulk import (staff/students) as an audit_logs row so
 * that GET /admin/import-history (action `import_*`, resource_type `import`)
 * can list it. tenant_id/user_id come from the caller's JWT, never the body.
 */
@ApiTags('Admin')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('data')
@UseGuards(SupabaseGuard, RolesGuard)
export class DataImportLogController {
  constructor(private readonly prisma: PrismaService) {}

  @Post('import/log')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.PLATFORM_ADMIN)
  @ApiOperation({
    summary: 'Record a bulk-import execution in the audit trail',
    description:
      'Idempotent per (tenant, job): a retry returns the row already recorded.',
  })
  @ApiResponse({
    status: 201,
    description: 'Import recorded (or already recorded for this job)',
    type: ImportHistoryEntryDto,
  })
  @ApiResponse({
    status: 400,
    description: 'job_id is not a UUID or the body has unknown fields',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description:
      'Forbidden - role, no tenant-wide authority, or the token carries no tenant',
  })
  @ApiResponse({
    status: 404,
    description: 'No completed import job of this caller exists in the tenant',
  })
  @ApiResponse({
    status: 409,
    description:
      'A unique violation left no recoverable row for this job; retry the request',
  })
  @ApiResponse({
    status: 422,
    description: 'The completed job carries no valid server result',
  })
  @ApiResponse({
    status: 500,
    description: 'Audit write failed',
  })
  async logImport(
    @Body() dto: ImportLogDto,
    @Req() req: Request & RoleScopedRequest,
  ) {
    const caller = req.user as { sub?: string; tenant_id?: string } | undefined;
    const tenantId = requireTenantId(caller?.tenant_id);
    const userId = requireActorId(caller?.sub);
    // GET /admin/import-history is tenant-wide only (audit_logs has no school
    // column), so recording a row only tenant-wide admins can read is refused.
    assertTenantWideOrganizationScope(
      req.organizationScope,
      'Tenant-wide authority is required to record an import',
    );
    // The enqueuer (payload.userId, see PgQueueService.processImport) is the
    // only principal who may attest the job: another admin of the same tenant,
    // or of another school, cannot claim an import they did not run.
    const job = await this.prisma.job_queue.findFirst({
      where: {
        id: dto.job_id,
        tenant_id: tenantId,
        queue: QUEUE_NAMES.IMPORT,
        status: 'completed',
        payload: { path: ['userId'], equals: userId },
      },
      select: { id: true, payload: true },
    });
    if (!job) throw new NotFoundException('Completed import job not found');
    const canonical = canonicalImportOutcome(job.payload);
    const { success, failed } = canonical.result;
    // INV-CONTRACT-035: AuditService.record() would rewrite this to
    // 'client.reported' (client telemetry), hiding it from import-history.
    // This outcome is server-derived from a completed job, so it is stored
    // directly under the action the history reader lists.
    return createImportAuditOnce(this.prisma, {
      tenant_id: tenantId,
      user_id: userId,
      action: `${IMPORT_AUDIT_ACTION_PREFIX}${canonical.importType}`,
      resource_type: IMPORT_AUDIT_RESOURCE_TYPE,
      resource_id: job.id,
      changes: {
        import_type: canonical.importType,
        file_name: canonical.fileName,
        records_total: success + failed,
        records_success: success,
        records_failed: failed,
      },
      ip_address: req.ip,
      user_agent: req.headers['user-agent'],
      status: 'success',
    });
  }
}
