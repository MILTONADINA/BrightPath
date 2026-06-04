import {
  Controller,
  Post,
  Body,
  Param,
  UseGuards,
  Request,
  Patch,
  Delete,
  BadRequestException,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { SYNC_WRITE_ROLES } from '../auth/app-roles';
import {
  SyncHelperService,
  ALLOWED_SYNC_TABLES,
  SyncableTable,
} from './sync-helper.service';
import { SyncUpsertService, SyncUpsertResult } from './sync-upsert.service';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

/**
 * Sync Record Controller
 * Handles the Flutter native sync record endpoints (POST/PATCH/DELETE
 * /sync/record/:table[/:id]). Shares the @Controller('sync') prefix with
 * SyncController (legacy PWA route) and SyncOfflineController (offline pack).
 * Uses parameterized Prisma queries — no raw SQL to prevent injection.
 */
@ApiTags('Sync')
@ApiBearerAuth('supabase-jwt')
@Controller('sync')
@UseGuards(SupabaseGuard, RolesGuard)
// Offline writes (attendance/grades/students/classes) are staff-only. Was
// @SkipRoles() — any authenticated student/parent could forge grades or
// soft-delete records.
@Roles(...SYNC_WRITE_ROLES)
export class SyncRecordController {
  constructor(
    private readonly helper: SyncHelperService,
    private readonly upsertService: SyncUpsertService,
  ) {}

  /**
   * Flutter sync: POST /sync/record/:table (create)
   */
  @Post('record/:table')
  @Throttle({ long: { limit: 120, ttl: 60000 } }) // 120 sync writes/min/client
  @ApiOperation({ summary: 'Push offline sync record (Flutter create)' })
  @ApiResponse({ status: 201, description: 'Sync record pushed' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async syncRecordCreate(
    @Request() req: AuthenticatedRequest,
    @Param('table') table: string,
    // Loose body type on purpose: the global ValidationPipe would strip every
    // field not on a DTO, so the per-table whitelist DTO is applied inside
    // SyncUpsertService instead (where it knows which table's DTO to use).
    @Body() data: Record<string, unknown>,
  ) {
    return this.handleSyncPush(req, table, data);
  }

  /**
   * Flutter sync: PATCH /sync/record/:table/:id (update)
   */
  @Patch('record/:table/:id')
  @Throttle({ long: { limit: 120, ttl: 60000 } }) // 120 sync writes/min/client
  @ApiOperation({ summary: 'Push offline sync update (Flutter update)' })
  @ApiResponse({ status: 200, description: 'Sync record updated' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async syncRecordUpdate(
    @Request() req: AuthenticatedRequest,
    @Param('table') table: string,
    @Param('id') id: string,
    @Body() data: Record<string, unknown>,
  ) {
    return this.handleSyncPush(req, table, { ...data, id });
  }

  /**
   * Flutter sync: DELETE /sync/record/:table/:id (delete)
   */
  @Delete('record/:table/:id')
  @Throttle({ long: { limit: 120, ttl: 60000 } }) // 120 sync writes/min/client
  @ApiOperation({ summary: 'Push offline sync delete (Flutter delete)' })
  @ApiResponse({ status: 200, description: 'Sync record deleted' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async syncRecordDelete(
    @Request() req: AuthenticatedRequest,
    @Param('table') table: string,
    @Param('id') id: string,
  ) {
    const tenantId = req.user.tenant_id;
    if (!tenantId) throw new BadRequestException('Tenant context required');
    if (!ALLOWED_SYNC_TABLES.includes(table as SyncableTable)) {
      throw new BadRequestException(`Table '${table}' not allowed for sync`);
    }
    // Let DB/DomainException errors propagate to the global exception filter so
    // the client receives a real non-2xx status and the Flutter sync queue can
    // retry — previously the error was swallowed into a {success:false} 200
    // envelope that the client treated as success, silently dropping the delete.
    await this.helper.softDeleteSafe(table as SyncableTable, id, tenantId);
    return { success: true };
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
    // Persist the offline record. DomainException (409 conflict / 400 missing-FK
    // / validation) propagates to the global exception filter so the client
    // receives the correct status (the Flutter queue handles 409 specially) —
    // no more swallowing failures into a {success:false} envelope that the
    // client treated as success and so silently dropped the record.
    return this.upsertService.upsert(
      table as SyncableTable,
      data,
      req.user.sub,
      tenantId,
    );
  }
}
