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
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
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
 * Handles offline sync operations for PWA and Flutter (record endpoints).
 * Uses parameterized Prisma queries — no raw SQL to prevent injection.
 *
 * Flutter calls: POST /sync/record/:table (via SyncService._executeOperation)
 * PWA calls:     POST /sync/:table
 */
@ApiTags('Sync')
@ApiBearerAuth('supabase-jwt')
@Controller('sync')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class SyncController {
  constructor(private readonly helper: SyncHelperService) {}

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
      await this.helper.softDeleteSafe(table as SyncableTable, id, tenantId);
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Sync delete failed',
      };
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
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Sync failed',
      };
    }
  }
}
