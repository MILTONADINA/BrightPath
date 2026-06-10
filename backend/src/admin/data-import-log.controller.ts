import {
  Controller,
  Post,
  Body,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { AuditService } from '../audit/audit.service';
import { ImportLogDto } from './dto/import-log.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

/**
 * Records the outcome of a bulk import (staff/students) as an audit_logs row so
 * that GET /admin/import-history (which queries action contains "import") can
 * list it. tenant_id/user_id come from the caller's JWT, never the body.
 */
@ApiTags('Admin')
@ApiBearerAuth('supabase-jwt')
@Controller('data')
@UseGuards(SupabaseGuard, RolesGuard)
export class DataImportLogController {
  constructor(private readonly auditService: AuditService) {}

  @Post('import/log')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.PLATFORM_ADMIN)
  @ApiOperation({
    summary: 'Record a bulk-import execution in the audit trail',
  })
  async logImport(@Body() dto: ImportLogDto, @Req() req: Request) {
    const caller = req.user as { sub?: string; tenant_id?: string } | undefined;
    return this.auditService.record({
      tenantId: caller?.tenant_id ?? '',
      userId: caller?.sub,
      action: `import_${dto.import_type}`,
      resourceType: 'import',
      changes: {
        import_type: dto.import_type,
        file_name: dto.file_name,
        records_total: dto.records_total,
        records_success: dto.records_success,
        records_failed: dto.records_failed,
      },
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }
}
