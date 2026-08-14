import {
  Controller,
  Post,
  Body,
  Param,
  UseGuards,
  Request,
  BadRequestException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiBody,
  ApiExtraModels,
  ApiResponse,
  getSchemaPath,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { SYNC_WRITE_ROLES } from '../auth/app-roles';
import { ALLOWED_SYNC_TABLES, SyncableTable } from './sync-helper.service';
import { SyncUpsertService, SyncUpsertResult } from './sync-upsert.service';
import { SyncPushAttendanceDto } from './dto/sync-push-attendance.dto';
import { SyncPushClinicVisitDto } from './dto/sync-push-clinic.dto';
import { SyncPushGradeDto } from './dto/sync-push-grade.dto';
import { SyncPushSecurityRoundDto } from './dto/sync-push-security-round.dto';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
  // Normalized roles attached by RolesGuard — threaded into the grade upsert so
  // the offline-sync grade write mirrors the online POST /grades object-level
  // authorization (a plain teacher may only grade classes they are assigned to).
  userRoles?: string[];
}

/**
 * Sync Controller
 * Handles the legacy PWA offline sync route (POST /sync/:table) — the path the
 * portal's offline queue uses for ALL operations (sync-service.ts executeAction
 * `case 'create'`). It persists the offline-created/updated record through the
 * same tenant-scoped, FK-validated, idempotent, last-write-wins upsert the
 * Flutter record path uses, so a PWA offline create is actually written instead
 * of silently dropped (R7-10).
 *
 * Flutter record endpoints (POST/PATCH/DELETE /sync/record/:table[/:id])
 * live in SyncRecordController, sharing the @Controller('sync') prefix.
 */
@ApiTags('Sync')
@ApiBearerAuth('supabase-jwt')
@ApiExtraModels(
  SyncPushAttendanceDto,
  SyncPushGradeDto,
  SyncPushClinicVisitDto,
  SyncPushSecurityRoundDto,
)
@Controller('sync')
@UseGuards(SupabaseGuard, RolesGuard)
// Legacy PWA offline write path — staff-only (was @SkipRoles()).
@Roles(...SYNC_WRITE_ROLES)
export class SyncController {
  constructor(private readonly upsertService: SyncUpsertService) {}

  /**
   * PWA sync: POST /sync/:table (legacy)
   */
  @Post(':table')
  @ApiOperation({ summary: 'Push offline sync data for a table (PWA)' })
  @ApiBody({
    required: true,
    schema: {
      oneOf: [
        { $ref: getSchemaPath(SyncPushAttendanceDto) },
        { $ref: getSchemaPath(SyncPushGradeDto) },
        { $ref: getSchemaPath(SyncPushClinicVisitDto) },
        { $ref: getSchemaPath(SyncPushSecurityRoundDto) },
      ],
    },
  })
  @ApiResponse({ status: 201, description: 'Sync data pushed' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 409, description: 'Sync conflict (server is newer)' })
  async syncTable(
    @Request() req: AuthenticatedRequest,
    @Param('table') table: string,
    // Loose body type on purpose: the global ValidationPipe (whitelist +
    // forbidNonWhitelisted) would strip every field not on a DTO, so the
    // per-table whitelist DTO is applied inside SyncUpsertService instead.
    @Body() data: Record<string, unknown>,
  ): Promise<SyncUpsertResult> {
    return this.handleSyncPush(req, table, data);
  }

  private async handleSyncPush(
    req: AuthenticatedRequest,
    table: string,
    data: Record<string, unknown>,
  ): Promise<SyncUpsertResult> {
    const tenantId = req.user.tenant_id;
    if (!tenantId) throw new BadRequestException('Tenant context required');
    if (!ALLOWED_SYNC_TABLES.includes(table as SyncableTable)) {
      throw new BadRequestException(`Table '${table}' not allowed for sync`);
    }
    // R7-10: actually persist the offline record. Previously this only ran an
    // UPDATE …SET updated_at when data.id was present (and nothing otherwise),
    // so an offline-created attendance/grade was reported success:true but
    // never written — silent data loss. SyncUpsertService.upsert insert-or-
    // updates by the client UUID (tenant-scoped, FK-validated, idempotent, LWW)
    // and throws on read-only tables (students/classes ⇒ 400) and stale writes
    // (⇒ 409) so the portal queue branches on the real HTTP status (it treats a
    // non-2xx as a retryable failure, never silently dropping the write).
    return this.upsertService.upsert(
      table as SyncableTable,
      data,
      req.user.sub,
      tenantId,
      req.userRoles,
    );
  }
}
