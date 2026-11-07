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
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { AuditService } from '../audit/audit.service';
import { ImportLogDto } from './dto/import-log.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { QUEUE_NAMES } from '../queues/queue.constants';
import { importAuditFromPayload } from '../queues/import-job-result';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

/**
 * Records the outcome of a bulk import (staff/students) as an audit_logs row so
 * that GET /admin/import-history can list it (resource_type and action prefix
 * from import-audit.constants). The outcome is derived from the completed durable
 * job; tenant_id/user_id come from the caller's JWT, never the body.
 */
@ApiTags('Admin')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('data')
@UseGuards(SupabaseGuard, RolesGuard)
export class DataImportLogController {
  constructor(
    private readonly auditService: AuditService,
    private readonly prisma: PrismaService,
  ) {}

  @Post('import/log')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.PLATFORM_ADMIN)
  @ApiOperation({
    summary: 'Record a bulk-import execution in the audit trail',
  })
  async logImport(@Body() dto: ImportLogDto, @Req() req: Request) {
    const caller = req.user as { sub?: string; tenant_id?: string } | undefined;
    const tenantId = requireTenantId(caller?.tenant_id);
    const actorId = requireActorId(caller?.sub);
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
    return this.auditService.recordImportOutcome({
      tenantId,
      userId: actorId,
      importType: canonical.importType,
      resourceId: job.id,
      changes: {
        import_type: canonical.importType,
        file_name: canonical.fileName,
        records_total: success + failed,
        records_success: success,
        records_failed: failed,
      },
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }
}
