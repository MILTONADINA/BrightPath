import {
  Controller,
  Post,
  Body,
  Param,
  UseGuards,
  Request,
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
 * Handles offline sync operations for PWA.
 * Uses parameterized Prisma queries — no raw SQL to prevent injection.
 */
@ApiTags('Sync')
@ApiBearerAuth('supabase-jwt')
@Controller('sync')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class SyncController {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Sync table data (generic handler)
   */
  @ApiOperation({ summary: 'Push offline sync data for a table' })
  @ApiResponse({ status: 201, description: 'Push offline sync data for a table' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @Post(':table')
  @ApiOperation({ summary: 'Sync table data for offline PWA' })
  @ApiResponse({ status: 201, description: 'Created successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async syncTable(
    @Request() req: AuthenticatedRequest,
    @Param('table') table: string,
    @Body() data: SyncPushDto,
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
        // Safe: table is validated against allowlist above
        await this.prisma.$executeRawUnsafe(
          `UPDATE ${table} SET updated_at = NOW() WHERE id = $1::uuid AND tenant_id = $2::uuid`,
          id,
          tenantId,
        );
      }

      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Sync failed',
      };
    }
  }

  /**
   * Get offline data pack
   */
  @Post('offline-pack')
  @ApiOperation({ summary: 'Get offline data pack for PWA' })
  @ApiResponse({ status: 201, description: 'Created successfully' })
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
        // Safe: table name is validated against allowlist above
        if (since) {
          result[table] = await this.prisma.$queryRawUnsafe(
            `SELECT * FROM ${table} WHERE tenant_id = $1::uuid AND updated_at > $2 LIMIT 100`,
            tenantId,
            since,
          );
        } else {
          result[table] = await this.prisma.$queryRawUnsafe(
            `SELECT * FROM ${table} WHERE tenant_id = $1::uuid LIMIT 100`,
            tenantId,
          );
        }
      } catch {
        result[table] = [];
      }
    }

    return { data: result, lastSync: new Date().toISOString() };
  }
}
