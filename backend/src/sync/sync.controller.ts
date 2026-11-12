import { Controller, Post, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
  ApiResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { SYNC_WRITE_ROLES } from '../auth/app-roles';
import {
  OfflineRecoveryOperationGate,
  offlineRecoveryUnavailable,
} from '../offline/offline-recovery.helper';

/**
 * POST /sync/:table — the legacy generic table envelope (feature 57 FR-008,
 * FR-019). It no longer writes anything: every request answers the single
 * registered disabled-operation response (RELEASE.OPERATION.DISABLED, 404,
 * fixed copy; O-53-4, DC-5) before any body is read or any row is touched.
 * The feature 28 profile gate answers first; the handler refuses even when a
 * future profile admits `sync.replay`, because a generic envelope is never an
 * admissible operation. Offline writes go through POST /sync/intents and
 * POST /sync/intents/batch (SyncOperationController). The route is removed at
 * migration step (4).
 */
@ApiTags('Sync')
@ApiBearerAuth('supabase-jwt')
@Controller('sync')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...SYNC_WRITE_ROLES)
export class SyncController {
  @Post(':table')
  @OfflineRecoveryOperationGate('sync.replay')
  @ApiOperation({
    summary:
      'Disabled: generic table envelopes are not accepted; submit a generated intent to POST /sync/intents',
    deprecated: true,
  })
  @ApiParam({
    name: 'table',
    type: 'string',
    description: 'Requested table name; refused without being read',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  refuseTableEnvelope(): never {
    throw offlineRecoveryUnavailable();
  }
}
