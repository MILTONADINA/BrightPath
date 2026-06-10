import {
  Controller,
  Post,
  Body,
  Param,
  UseGuards,
  Request,
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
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
import { SyncPushDto } from './dto/sync-push.dto';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

/**
 * Sync Controller
 * Handles the legacy PWA offline sync route (POST /sync/:table).
 * Uses parameterized Prisma queries — no raw SQL to prevent injection.
 *
 * Flutter record endpoints (POST/PATCH/DELETE /sync/record/:table[/:id])
 * live in SyncRecordController, sharing the @Controller('sync') prefix.
 */
@ApiTags('Sync')
@ApiBearerAuth('supabase-jwt')
@Controller('sync')
@UseGuards(SupabaseGuard, RolesGuard)
// Legacy PWA offline write path — staff-only (was @SkipRoles()).
@Roles(...SYNC_WRITE_ROLES)
export class SyncController {
  constructor(private readonly helper: SyncHelperService) {}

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

  private async handleSyncPush(
    req: AuthenticatedRequest,
    table: string,
    data: SyncPushDto,
  ) {
    const tenantId = req.user.tenant_id;
    if (!tenantId) throw new BadRequestException('Tenant context required');
    if (!ALLOWED_SYNC_TABLES.includes(table as SyncableTable)) {
      throw new BadRequestException(`Table '${table}' not allowed for sync`);
    }
    try {
      const id = data.id;
      if (id) {
        await this.helper.touchUpdatedAtSafe(
          table as SyncableTable,
          id,
          tenantId,
        );
      }
      return { success: true };
    } catch (error) {
      // SG-29/BDB-12: a failed push must be a 5xx so the PWA sync queue
      // retries it — 200+success:false silently marked the item as synced
      // (the portal queue branches on HTTP status, not the body).
      throw new InternalServerErrorException(
        error instanceof Error ? error.message : 'Sync failed',
      );
    }
  }
}
