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
  StreamableFile,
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
import { Readable } from 'stream';
import type { Response } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import {
  SECURITY_AUDIT_CAPABILITIES,
  SECURITY_AUDIT_CAPABILITY_SOURCE,
  type SecurityAuditCapabilitySource,
} from '../common/capabilities/security-audit.capabilities';
import { AuditExportService } from './audit-export.service';
import { assertAuditExportScope } from './audit-export.helper';
import {
  resolveSecurityAuditActor,
  type SecurityAuditRequest,
} from './security-audit-actor.helper';
import {
  SecurityAuditCreateExportDto,
  SecurityAuditTenantQueryDto,
} from './dto/security-audit.dto';
import { attachmentDisposition } from '../common/security-content/context-encoders.helper';

const EXPORT_ROLES = [
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.OWNER,
  UserRole.PLATFORM_ADMIN,
] as const;

/**
 * BP-AUDIT-EXPORT-001 evidence export (FR-001, FR-002, FR-005). Every route
 * needs the distinct `audit.export` capability (deny-by-default until
 * OWNER-GRANT-001) and, for support principals, an active exceptional grant;
 * a denial is identity-opaque. Disabled in FIRST_SCHOOL_PORTAL_V1. Online
 * only: responses are never cacheable.
 */
@ApiTags('Audit')
@ApiBearerAuth('supabase-jwt')
@ApiResponse({ status: 403, description: 'AUDIT.EXPORT.NOT_AUTHORIZED (identity-opaque)' })
@Controller('audit-logs/exports')
@UseGuards(SupabaseGuard, RolesGuard)
export class SecurityAuditController {
  constructor(
    private readonly exports: AuditExportService,
    private readonly prisma: PrismaService,
    @Inject(SECURITY_AUDIT_CAPABILITY_SOURCE)
    private readonly capabilities: SecurityAuditCapabilitySource,
  ) {}

  private actor(req: SecurityAuditRequest, route: string, tenantId?: string, purpose?: string) {
    return resolveSecurityAuditActor(this.prisma, this.capabilities, req, {
      operation: 'EXPORT',
      capability: SECURITY_AUDIT_CAPABILITIES.EXPORT,
      requestedTenantId: tenantId,
      route,
      purpose,
    });
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(...EXPORT_ROLES)
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Create an audit evidence snapshot (captures the upper sequence)' })
  @ApiResponse({ status: 201, description: 'Snapshot created or replayed for the same intent' })
  @ApiResponse({ status: 404, description: 'AUDIT.EXPORT.NOT_FOUND: scope not held' })
  @ApiResponse({ status: 409, description: 'AUDIT.INTENT.CONFLICT' })
  @ApiResponse({ status: 503, description: 'AUDIT.CHECKPOINT.UNAVAILABLE' })
  async create(@Body() dto: SecurityAuditCreateExportDto, @Req() req: SecurityAuditRequest) {
    const actor = await this.actor(req, 'POST /audit-logs/exports', dto.tenant_id, dto.purpose);
    assertAuditExportScope(actor, dto.organization_id ?? null);
    return this.exports.createSnapshot(actor, dto);
  }

  @Get(':id')
  @Roles(...EXPORT_ROLES)
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Snapshot status, completeness and manifest' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Snapshot (completeness PARTIAL is not an error)' })
  @ApiResponse({ status: 404, description: 'AUDIT.EXPORT.NOT_FOUND' })
  async get(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: SecurityAuditTenantQueryDto,
    @Req() req: SecurityAuditRequest,
  ) {
    const actor = await this.actor(req, 'GET /audit-logs/exports/:id', query.tenant_id);
    return this.exports.getSnapshot(actor, id);
  }

  @Get(':id/download')
  @Roles(...EXPORT_ROLES)
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Stream the redacted NDJSON artifact (receipt committed first)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiProduces('application/x-ndjson')
  @ApiResponse({ status: 200, description: 'Manifest line, fact lines, end line' })
  @ApiResponse({ status: 409, description: 'AUDIT.INTEGRITY.BREAK (sequence and class, no payload)' })
  @ApiResponse({ status: 410, description: 'AUDIT.SNAPSHOT.EXPIRED' })
  @ApiResponse({ status: 429, description: 'AUDIT.EXPORT.LIMIT_REACHED' })
  async download(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: SecurityAuditTenantQueryDto,
    @Req() req: SecurityAuditRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const actor = await this.actor(req, 'GET /audit-logs/exports/:id/download', query.tenant_id);
    const artifact = await this.exports.openDownload(actor, id);
    res.setHeader('Cache-Control', 'no-store');
    return new StreamableFile(Readable.from(artifact.body), {
      type: 'application/x-ndjson',
      disposition: attachmentDisposition(artifact.filename),
    });
  }
}
