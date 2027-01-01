import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiProduces,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { replayedAuditExport } from './security-audit-replay.view';
import { PrismaService } from '../prisma/prisma.service';
import {
  SECURITY_AUDIT_CAPABILITY_SOURCE,
  type SecurityAuditCapabilitySource,
} from '../common/capabilities/security-audit.capabilities';
import { AuditExportService } from './audit-export.service';
import { assertAuditExportScope } from './audit-export.helper';
import type { SecurityAuditRequest } from './security-audit-actor.helper';
import {
  SecurityAuditCreateExportDto,
  SecurityAuditTenantQueryDto,
} from './dto/security-audit.dto';
import { EXPORT_ROLES } from './security-audit-routes.helper';
import * as routes from './security-audit-routes.helper';
import * as docs from './security-audit.swagger';
import { ReleaseOperationDisabled } from '../common/decorators/release-operation-disabled.decorator';
import { SchoolDataExport } from '../common/decorators/school-data-export.decorator';

@ApiTags('Audit')
@ApiBearerAuth('supabase-jwt')
@ApiResponse(docs.EXPORT_FORBIDDEN)
@Controller('audit-logs/exports')
@UseGuards(SupabaseGuard, RolesGuard)
@AdmitsSchoolGrant('audit.export') // FR-001: the grant alone passes the door
export class SecurityAuditController {
  constructor(
    private readonly exports: AuditExportService,
    private readonly prisma: PrismaService,
    @Inject(SECURITY_AUDIT_CAPABILITY_SOURCE)
    private readonly capabilities: SecurityAuditCapabilitySource,
  ) {}

  private actor(
    req: SecurityAuditRequest,
    route: string,
    tenantId?: string,
    purpose?: string,
  ) {
    return routes.securityAuditExportActor(
      this.prisma,
      this.capabilities,
      req,
      route,
      tenantId,
      purpose,
    );
  }

  @Post()
  @ReplayedThrough(replayedAuditExport)
  @SchoolDataExport()
  @HttpCode(HttpStatus.CREATED)
  @Roles(...EXPORT_ROLES)
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiOperation(docs.CREATE_OP)
  @ApiResponse(docs.CREATE_CREATED)
  @ApiResponse(docs.CREATE_NOT_FOUND)
  @ApiResponse(docs.CREATE_CONFLICT)
  @ApiResponse(docs.CREATE_UNAVAILABLE)
  async create(
    @Body() dto: SecurityAuditCreateExportDto,
    @Req() req: SecurityAuditRequest,
  ) {
    const actor = await this.actor(
      req,
      'POST /audit-logs/exports',
      dto.tenant_id,
      dto.purpose,
    );
    assertAuditExportScope(actor, dto.organization_id ?? null);
    return this.exports.createSnapshot(actor, dto);
  }

  @Get(':id')
  @Roles(...EXPORT_ROLES)
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiOperation(docs.GET_OP)
  @ApiParam(docs.ID_PARAM)
  @ApiResponse(docs.GET_OK)
  @ApiResponse(docs.GET_NOT_FOUND)
  async get(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: SecurityAuditTenantQueryDto,
    @Req() req: SecurityAuditRequest,
  ) {
    const actor = await this.actor(
      req,
      'GET /audit-logs/exports/:id',
      query.tenant_id,
    );
    return this.exports.getSnapshot(actor, id);
  }

  @Get(':id/download')
  @ReleaseOperationDisabled('audit.export.download')
  @Roles(...EXPORT_ROLES)
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiOperation(docs.DOWNLOAD_OP)
  @ApiParam(docs.ID_PARAM)
  @ApiProduces('application/x-ndjson')
  @ApiResponse(docs.DOWNLOAD_OK)
  @ApiResponse(docs.DOWNLOAD_BREAK)
  @ApiResponse(docs.DOWNLOAD_EXPIRED)
  @ApiResponse(docs.DOWNLOAD_LIMIT)
  async download(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: SecurityAuditTenantQueryDto,
    @Req() req: SecurityAuditRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const actor = await this.actor(
      req,
      'GET /audit-logs/exports/:id/download',
      query.tenant_id,
    );
    return routes.streamAuditExportDownload(this.exports, actor, id, res);
  }
}
