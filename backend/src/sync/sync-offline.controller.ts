import {
  Controller,
  Post,
  Body,
  UseGuards,
  Request,
  BadRequestException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SyncHelperService } from './sync-helper.service';
import { OfflinePackRequestDto } from './dto/offline-pack-request.dto';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

const ALLOWED_READ_TABLES = [
  'students',
  'classes',
  'subjects',
  'staff',
] as const;
type AllowedReadTable = (typeof ALLOWED_READ_TABLES)[number];

/**
 * Sync Offline Pack Controller
 * Handles the offline data pack endpoint for PWA and Flutter.
 *
 * IMPORTANT: offline-pack MUST be registered BEFORE :table to avoid route shadowing.
 * Both SyncController and SyncOfflineController use @Controller('sync') — NestJS
 * merges routes. Because SyncOfflineController is listed first in the module,
 * POST /sync/offline-pack is registered before POST /sync/:table.
 */
@ApiTags('Sync')
@ApiBearerAuth('supabase-jwt')
@Controller('sync')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class SyncOfflineController {
  constructor(private readonly helper: SyncHelperService) {}

  @Post('offline-pack')
  @ApiOperation({ summary: 'Get offline data pack for PWA/Flutter' })
  @ApiResponse({ status: 200, description: 'Offline data returned' })
  @ApiResponse({
    status: 400,
    description: 'Validation failed or missing tenant',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getOfflinePack(
    @Request() req: AuthenticatedRequest,
    @Body() data: OfflinePackRequestDto,
  ) {
    const tenantId = req.user.tenant_id;
    if (!tenantId) throw new BadRequestException('Tenant context required');

    const result: Record<string, unknown[]> = {};
    const failedTables: string[] = [];
    const since = data.since ? new Date(data.since) : null;

    for (const table of data.tables) {
      if (!ALLOWED_READ_TABLES.includes(table as AllowedReadTable)) {
        continue;
      }
      try {
        result[table] = await this.helper.queryTableSafe(
          table,
          tenantId,
          since,
        );
      } catch {
        // R6-23: a transient DB error while assembling the pack must NOT be
        // masked as an empty table. Returning [] would be indistinguishable
        // from "tenant genuinely has no rows" and would let the client
        // overwrite its cache with nothing. Leave the failed table absent from
        // `data` and record it so the client can retry just that table.
        failedTables.push(table);
      }
    }

    // R6-23: only advance the sync cursor (`lastSync`) when EVERY requested
    // table succeeded. On a partial failure we surface `partial`/`failedTables`
    // and withhold `lastSync` so the client does not mark the pack as current
    // and silently lose the data it failed to fetch.
    if (failedTables.length > 0) {
      return { data: result, partial: true, failedTables };
    }

    return { data: result, lastSync: new Date().toISOString() };
  }
}
