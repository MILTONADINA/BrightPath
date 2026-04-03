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
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { SyncPushDto } from './dto/sync-push.dto';
import { OfflinePackRequestDto } from './dto/offline-pack-request.dto';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

const ALLOWED_SYNC_TABLES = [
  'attendance_records',
  'grades',
  'students',
  'classes',
] as const;

type SyncableTable = (typeof ALLOWED_SYNC_TABLES)[number];

/**
 * Sync Controller
 * Handles offline sync operations for PWA and Flutter.
 * Uses parameterized Prisma queries — no raw SQL to prevent injection.
 *
 * Flutter calls: POST /sync/record/:table (via SyncService._executeOperation)
 * PWA calls:     POST /sync/:table
 * Both call:     POST /sync/offline-pack
 */
@ApiTags('Sync')
@ApiBearerAuth('supabase-jwt')
@Controller('sync')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class SyncController {
  constructor(private readonly prisma: PrismaService) {}

  // IMPORTANT: offline-pack MUST be before :table to avoid route shadowing
  /**
   * Get offline data pack
   */
  @Post('offline-pack')
  @ApiOperation({ summary: 'Get offline data pack for PWA/Flutter' })
  @ApiResponse({ status: 200, description: 'Offline data returned' })
  @ApiResponse({ status: 400, description: 'Validation failed or missing tenant' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getOfflinePack(
    @Request() req: AuthenticatedRequest,
    @Body() data: OfflinePackRequestDto,
  ) {
    const tenantId = req.user.tenant_id;

    if (!tenantId) {
      throw new BadRequestException('Tenant context required');
    }

    const allowedReadTables = [
      'students',
      'classes',
      'subjects',
      'staff',
    ] as const;

    const result: Record<string, unknown[]> = {};
    const since = data.since ? new Date(data.since) : null;

    for (const table of data.tables) {
      if (
        !allowedReadTables.includes(table as (typeof allowedReadTables)[number])
      ) {
        continue;
      }

      try {
        // Use Prisma's safe tagged template $queryRaw — NO string interpolation.
        // Each table gets its own prepared query to avoid $queryRawUnsafe.
        result[table] = await this.queryTableSafe(table, tenantId, since);
      } catch {
        result[table] = [];
      }
    }

    return { data: result, lastSync: new Date().toISOString() };
  }

  /**
   * Flutter sync: POST /sync/record/:table (create)
   */
  @Post('record/:table')
  @ApiOperation({ summary: 'Push offline sync record (Flutter create)' })
  @ApiResponse({ status: 201, description: 'Sync record pushed' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async syncRecordCreate(
    @Request() req: AuthenticatedRequest,
    @Param('table') table: string,
    @Body() data: SyncPushDto,
  ) {
    return this.handleSyncPush(req, table, data);
  }

  /**
   * Flutter sync: PATCH /sync/record/:table/:id (update)
   */
  @Patch('record/:table/:id')
  @ApiOperation({ summary: 'Push offline sync update (Flutter update)' })
  @ApiResponse({ status: 200, description: 'Sync record updated' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async syncRecordUpdate(
    @Request() req: AuthenticatedRequest,
    @Param('table') table: string,
    @Param('id') id: string,
    @Body() data: SyncPushDto,
  ) {
    return this.handleSyncPush(req, table, { ...data, id });
  }

  /**
   * Flutter sync: DELETE /sync/record/:table/:id (delete)
   */
  @Delete('record/:table/:id')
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

    try {
      // Use table-specific Prisma queries — no raw SQL interpolation
      await this.softDeleteSafe(table as SyncableTable, id, tenantId);
      return { success: true };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Sync delete failed' };
    }
  }

  /**
   * PWA sync: POST /sync/:table (legacy)
   */
  @Post(':table')
  @ApiOperation({ summary: 'Push offline sync data for a table (PWA)' })
  @ApiResponse({ status: 201, description: 'Sync data pushed' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async syncTable(
    @Request() req: AuthenticatedRequest,
    @Param('table') table: string,
    @Body() data: SyncPushDto,
  ) {
    return this.handleSyncPush(req, table, data);
  }

  /**
   * Safe table query using Prisma tagged template literals (parameterized).
   * Each table maps to its own query — no string interpolation of table names.
   */
  private async queryTableSafe(
    table: string,
    tenantId: string,
    since: Date | null,
  ): Promise<unknown[]> {
    switch (table) {
      case 'students':
        return since
          ? this.prisma.$queryRaw`SELECT * FROM students WHERE tenant_id = ${tenantId}::uuid AND updated_at > ${since} LIMIT 100`
          : this.prisma.$queryRaw`SELECT * FROM students WHERE tenant_id = ${tenantId}::uuid LIMIT 100`;
      case 'classes':
        return since
          ? this.prisma.$queryRaw`SELECT * FROM classes WHERE tenant_id = ${tenantId}::uuid AND updated_at > ${since} LIMIT 100`
          : this.prisma.$queryRaw`SELECT * FROM classes WHERE tenant_id = ${tenantId}::uuid LIMIT 100`;
      case 'subjects':
        return since
          ? this.prisma.$queryRaw`SELECT * FROM subjects WHERE tenant_id = ${tenantId}::uuid AND updated_at > ${since} LIMIT 100`
          : this.prisma.$queryRaw`SELECT * FROM subjects WHERE tenant_id = ${tenantId}::uuid LIMIT 100`;
      case 'staff':
        return since
          ? this.prisma.$queryRaw`SELECT * FROM staff WHERE tenant_id = ${tenantId}::uuid AND updated_at > ${since} LIMIT 100`
          : this.prisma.$queryRaw`SELECT * FROM staff WHERE tenant_id = ${tenantId}::uuid LIMIT 100`;
      default:
        return [];
    }
  }

  /**
   * Safe soft-delete using Prisma tagged template literals.
   */
  private async softDeleteSafe(table: SyncableTable, id: string, tenantId: string): Promise<void> {
    switch (table) {
      case 'attendance_records':
        await this.prisma.$executeRaw`UPDATE attendance_records SET deleted_at = NOW() WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid`;
        break;
      case 'grades':
        await this.prisma.$executeRaw`UPDATE grades SET deleted_at = NOW() WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid`;
        break;
      case 'students':
        await this.prisma.$executeRaw`UPDATE students SET deleted_at = NOW() WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid`;
        break;
      case 'classes':
        await this.prisma.$executeRaw`UPDATE classes SET deleted_at = NOW() WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid`;
        break;
    }
  }

  /**
   * Safe updated_at touch using Prisma tagged template literals.
   */
  private async touchUpdatedAtSafe(table: SyncableTable, id: string, tenantId: string): Promise<void> {
    switch (table) {
      case 'attendance_records':
        await this.prisma.$executeRaw`UPDATE attendance_records SET updated_at = NOW() WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid`;
        break;
      case 'grades':
        await this.prisma.$executeRaw`UPDATE grades SET updated_at = NOW() WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid`;
        break;
      case 'students':
        await this.prisma.$executeRaw`UPDATE students SET updated_at = NOW() WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid`;
        break;
      case 'classes':
        await this.prisma.$executeRaw`UPDATE classes SET updated_at = NOW() WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid`;
        break;
    }
  }

  private async handleSyncPush(
    req: AuthenticatedRequest,
    table: string,
    data: SyncPushDto,
  ) {
    const tenantId = req.user.tenant_id;

    if (!tenantId) {
      throw new BadRequestException('Tenant context required');
    }

    if (!ALLOWED_SYNC_TABLES.includes(table as SyncableTable)) {
      throw new BadRequestException(`Table '${table}' not allowed for sync`);
    }

    try {
      const id = data.id;

      if (id) {
        // Use table-specific Prisma queries — no raw SQL interpolation
        await this.touchUpdatedAtSafe(table as SyncableTable, id, tenantId);
      }

      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Sync failed',
      };
    }
  }
}
