import {
  BadRequestException,
  Body,
  Controller,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SYNC_WRITE_ROLES } from '../auth/app-roles';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { SyncRepairAdvisoryDto } from './dto/sync-repair-advisory.dto';
import { SyncRepairAdvisoryView } from './dto/sync-response.dto';
import {
  SyncRepairAdvisoryResult,
  SyncRepairAdvisoryService,
} from './sync-repair-advisory.service';

/** POST /sync/repair-advisories (US-57.6, BP-OFFLINE-REPAIR-001). */
@ApiTags('Sync')
@ApiBearerAuth('supabase-jwt')
@Controller('sync/repair-advisories')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...SYNC_WRITE_ROLES)
export class SyncRepairAdvisoryController {
  constructor(private readonly service: SyncRepairAdvisoryService) {}

  @Post()
  @Throttle({ long: { limit: 30, ttl: 60000 } })
  @ApiOperation({
    summary:
      'Acknowledge a client repair/reset with the disclosed unsynced count and recovery point',
  })
  @ApiResponse({
    status: 201,
    type: SyncRepairAdvisoryView,
    description: 'First (or replayed) advisory',
  })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({
    status: 409,
    description: 'Same intent with different content',
  })
  acknowledge(
    @Req() req: AuthenticatedRequest,
    @Body() dto: SyncRepairAdvisoryDto,
  ): Promise<SyncRepairAdvisoryResult> {
    const tenantId = req.user.tenant_id;
    if (!tenantId) throw new BadRequestException('Tenant context required');
    return this.service.acknowledge(dto, req.user.sub, tenantId);
  }
}
