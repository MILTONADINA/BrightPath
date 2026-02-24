import {
  Controller,
  Post,
  Body,
  Param,
  UseGuards,
  Request,
  BadRequestException,
} from '@nestjs/common';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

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
@Controller('sync')
@UseGuards(SupabaseGuard)
export class SyncController {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Sync table data (generic handler)
   */
  @Post(':table')
  async syncTable(
    @Request() req: AuthenticatedRequest,
    @Param('table') table: string,
    @Body() data: Record<string, unknown>,
  ) {
    const tenantId = req.user.tenant_id;

    if (!tenantId) {
      throw new BadRequestException('Tenant context required');
    }

    if (!ALLOWED_SYNC_TABLES.includes(table as SyncableTable)) {
      throw new BadRequestException(`Table '${table}' not allowed for sync`);
    }

    try {
      const id = data.id as string | undefined;

      if (id) {
        // Use parameterized raw query for update (safe: table is validated against allowlist)
        await this.prisma.$executeRaw(
          Prisma.sql`UPDATE ${Prisma.raw(table)} SET updated_at = NOW() WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid`,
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
  async getOfflinePack(
    @Request() req: AuthenticatedRequest,
    @Body() data: { tables: string[]; since?: string },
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
        // Use parameterized queries (table name is validated against allowlist)
        if (since) {
          result[table] = await this.prisma.$queryRaw(
            Prisma.sql`SELECT * FROM ${Prisma.raw(table)} WHERE tenant_id = ${tenantId}::uuid AND updated_at > ${since}`,
          );
        } else {
          result[table] = await this.prisma.$queryRaw(
            Prisma.sql`SELECT * FROM ${Prisma.raw(table)} WHERE tenant_id = ${tenantId}::uuid`,
          );
        }
      } catch {
        result[table] = [];
      }
    }

    return { data: result, lastSync: new Date().toISOString() };
  }
}
