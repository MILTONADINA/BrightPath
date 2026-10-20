import {
  Controller,
  Post,
  Body,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { ImportLogDto } from './dto/import-log.dto';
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
  })
  async logImport(@Body() dto: ImportLogDto, @Req() req: Request) {
    const caller = req.user as { sub?: string; tenant_id?: string } | undefined;
    const tenantId = caller?.tenant_id ?? '';
    const job = await this.prisma.job_queue.findFirst({
      where: {
        id: dto.job_id,
        tenant_id: tenantId,
        queue: QUEUE_NAMES.IMPORT,
        status: 'completed',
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
    return this.prisma.audit_logs.create({
      data: {
        tenant_id: tenantId,
        user_id: caller?.sub,
        action: `import_${canonical.importType}`,
        resource_type: 'import',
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
      },
    });
  }
}
