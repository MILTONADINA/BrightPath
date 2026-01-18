import {
  Controller,
  Post,
  Body,
  Param,
  UseGuards,
  Request,
} from '@nestjs/common';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

/**
 * Sync Controller
 * Handles offline sync operations for PWA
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

    // Validate table is allowed for sync
    const allowedTables = [
      'attendance',
      'grades',
      'assignments',
      'students',
      'classes',
    ];

    if (!allowedTables.includes(table)) {
      return { success: false, error: `Table ${table} not allowed for sync` };
    }

    try {
      // Generic upsert based on table
      const id = data.id as string;

      // Use raw query for flexibility
      const columns = Object.keys(data).join(', ');
      const values = Object.values(data);

      if (id) {
        // Update existing
        await this.prisma.$executeRawUnsafe(
          `UPDATE ${table} SET ${Object.keys(data)
            .map((k, i) => `${k} = $${i + 1}`)
            .join(', ')} WHERE id = '${id}' AND tenant_id = '${tenantId}'`,
          ...values,
        );
      } else {
        // Insert new
        await this.prisma.$executeRawUnsafe(
          `INSERT INTO ${table} (${columns}, tenant_id) VALUES (${values.map((_, i) => `$${i + 1}`).join(', ')}, '${tenantId}')`,
          ...values,
        );
      }

      return { success: true };
    } catch (error) {
      return { success: false, error: String(error) };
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
      return { error: 'No tenant' };
    }

    const result: Record<string, unknown[]> = {};
    const since = data.since ? new Date(data.since) : null;

    for (const table of data.tables) {
      const allowedTables = ['students', 'classes', 'subjects', 'staff'];
      if (!allowedTables.includes(table)) continue;

      try {
        const query = since
          ? `SELECT * FROM ${table} WHERE tenant_id = '${tenantId}' AND updated_at > '${since.toISOString()}'`
          : `SELECT * FROM ${table} WHERE tenant_id = '${tenantId}'`;

        result[table] = await this.prisma.$queryRawUnsafe(query);
      } catch {
        result[table] = [];
      }
    }

    return { data: result, lastSync: new Date().toISOString() };
  }
}
