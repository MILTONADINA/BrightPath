import {
  Controller,
  Post,
  Body,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Request } from 'express';
import { ImportLogDto } from './dto/import-log.dto';
import { ImportHistoryEntryDto } from './dto/import-history-response.dto';
import {
  IMPORT_AUDIT_ACTION_PREFIX,
  IMPORT_AUDIT_RESOURCE_TYPE,
} from './import-history-page.helper';
import { createImportAuditOnce } from './import-audit-write.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { QUEUE_NAMES } from '../queues/queue.constants';
import { importAuditFromPayload } from '../queues/import-job-result';

/**
 * Records the outcome of a bulk import (staff/students) as an audit_logs row so
 * that GET /admin/import-history (action `import_*`, resource_type `import`)
 * can list it. tenant_id/user_id come from the caller's JWT, never the body.
 */
@ApiTags('Admin')
@ApiBearerAuth('supabase-jwt')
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
    description: 'Forbidden - role, or the token carries no tenant or user',
  })
  @ApiResponse({
    status: 404,
    description: 'No completed import job of this caller exists in the tenant',
  })
  @ApiResponse({
    status: 422,
    description: 'The completed job carries no valid server result',
  })
  @ApiResponse({
    status: 500,
    description:
      'Audit write failed, or a unique violation left no recoverable row',
  })
  async logImport(@Body() dto: ImportLogDto, @Req() req: Request) {
    const caller = req.user as { sub?: string; tenant_id?: string } | undefined;
    const tenantId = caller?.tenant_id;
    const userId = caller?.sub;
    // No `?? ''` coercion: an identity-less token is a 403, never a query for
    // tenant '' and never an audit row attributed to nobody.
    if (!tenantId || !userId) {
      throw new ForbiddenException('No tenant or user context');
    }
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
    let canonical: ReturnType<typeof importAuditFromPayload>;
    try {
      canonical = importAuditFromPayload(job.payload);
    } catch (error) {
      throw new UnprocessableEntityException(
        'Completed import job has no valid server result',
        { cause: error },
      );
    }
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
