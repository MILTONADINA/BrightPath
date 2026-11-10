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
import { Roles, UserRole } from '../auth/roles.decorator';
import { type AppRole } from '../auth/app-roles';
import { SyncHelperService } from './sync-helper.service';
import { OfflinePackRequestDto } from './dto/offline-pack-request.dto';
import { canReadOfflineTable, ALLOWED_READ_TABLES } from './sync-offline-authz';
import type { AllowedReadTable } from './sync-offline-authz';
import { SyncPullCursorService } from './sync-pull-cursor.service';
import {
  resolvePullRequest,
  nextPullCheckpoint,
} from './sync-pull-cursor.helper';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
  userRoles?: AppRole[];
}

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
export class SyncOfflineController {
  constructor(
    private readonly helper: SyncHelperService,
    private readonly cursors: SyncPullCursorService,
  ) {}

  @Post('offline-pack')
  // SECURITY: explicit @Roles() union of every role that may legitimately pull
  // AT LEAST ONE allowed table — this makes RolesGuard run (validating tenant
  // and attaching req.userRoles) instead of short-circuiting on @SkipRoles().
  // STUDENT/PARENT are included so they can still pull classes/subjects; the
  // per-table gate below strips the students/staff roster from their pack.
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.FINANCE,
    UserRole.NURSE,
    UserRole.COUNSELOR,
    UserRole.PRINCIPAL,
    UserRole.STUDENT,
    UserRole.PARENT,
  )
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

    const scope = await this.helper.resolvePullScope(
      tenantId,
      req.user.sub,
      data.school_id,
    );
    const { binding, since } = resolvePullRequest(
      this.cursors,
      data,
      req.user.sub,
      tenantId,
    );
    const result: Record<string, unknown[]> = {};
    const deletes: Record<string, string[]> = {};
    const failedTables: string[] = [];
    const nextCursor = nextPullCheckpoint();

    for (const table of data.tables) {
      if (!ALLOWED_READ_TABLES.includes(table as AllowedReadTable)) {
        continue;
      }
      // SECURITY (sync-push-authz): gate roster tables (students/staff) to the
      // same roles the online list endpoints allow. A caller without the role
      // gets the table omitted (no roster, no directory) rather than a dump.
      if (!canReadOfflineTable(table, req.userRoles ?? [])) {
        continue;
      }
      try {
        result[table] = await this.helper.queryTableSafe(
          table,
          tenantId,
          since,
          scope,
        );
        // Incremental pulls also need soft-deletions (tombstones): a row deleted
        // after the device's lastSync is excluded by the live-only predicate, so
        // without this the device keeps withdrawn students / deactivated classes
        // forever. Full pulls (since=null) rebuild fresh, so no tombstones needed.
        if (since) {
          const gone = await this.helper.queryTombstonesSafe(
            table,
            tenantId,
            since,
            scope,
          );
          if (gone.length) deletes[table] = gone;
        }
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

    const cursor = this.cursors.issue(binding, nextCursor);
    return { data: result, deletes, lastSync: nextCursor, cursor };
  }
}
