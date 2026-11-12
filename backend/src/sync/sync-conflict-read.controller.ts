import {
  BadRequestException,
  Controller,
  Get,
  Param,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SYNC_WRITE_ROLES } from '../auth/app-roles';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { OfflineRecoveryOperationGate } from '../offline/offline-recovery.helper';
import { OfflineRecoveryReadThrottle } from '../offline/offline-recovery-throttle.helper';
import { SyncConflictReadService } from './sync-conflict-read.service';

@ApiTags('Sync')
@ApiBearerAuth('supabase-jwt')
@Controller('sync/conflicts')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...SYNC_WRITE_ROLES)
export class SyncConflictReadController {
  constructor(private readonly service: SyncConflictReadService) {}

  @Get(':table/:id')
  @OfflineRecoveryOperationGate('sync.conflict_read')
  @OfflineRecoveryReadThrottle()
  @ApiOperation({
    summary: 'Read the authorized current row for offline conflict detection',
  })
  read(
    @Req() req: AuthenticatedRequest,
    @Param('table') table: string,
    @Param('id') id: string,
  ) {
    const tenantId = req.user.tenant_id;
    if (!tenantId) throw new BadRequestException('Tenant context required');
    return this.service.read(table, id, tenantId, req.user.sub, req.userRoles);
  }
}
