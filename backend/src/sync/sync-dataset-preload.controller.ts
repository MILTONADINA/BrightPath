import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SYNC_WRITE_ROLES } from '../auth/app-roles';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  SyncDatasetLeaseSummaryDto,
  SyncDatasetPreloadPageDto,
  SyncDatasetPreloadParamsDto,
  SyncDatasetPreloadQueryDto,
} from './dto/sync-dataset-preload.dto';
import {
  SyncLeaseRenewDto,
  SyncLeaseRenewParamsDto,
} from './dto/sync-lease-renew.dto';
import {
  SyncDatasetPreloadPage,
  SyncDatasetPreloadService,
} from './sync-dataset-preload.service';
import type { PreloadLeaseSummary } from '../offline/offline-preload.types';

const IDEMPOTENCY_KEY = /^[A-Za-z0-9._:-]{8,128}$/;

/**
 * US-57.1 (FR-001, FR-003): one named dataset page with its descriptor and
 * authorization lease, and online-only lease renewal. Staff-only; production
 * traffic stays refused by the global ReleaseAdmissionGuard. Every instant is
 * the server clock; no client time is accepted.
 */
@ApiTags('Sync')
@ApiBearerAuth('supabase-jwt')
@Controller('sync')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...SYNC_WRITE_ROLES)
export class SyncDatasetPreloadController {
  constructor(private readonly service: SyncDatasetPreloadService) {}

  @Get('datasets/:datasetId/preload')
  @Throttle({ long: { limit: 30, ttl: 60000 } })
  @ApiOperation({
    summary:
      'One bounded page of a named dataset version with descriptor and lease (FR-001, FR-003)',
  })
  @ApiOkResponse({ type: SyncDatasetPreloadPageDto })
  @ApiResponse({
    status: 403,
    description:
      'Not scoped, scope revoked, lease revoked or dataset not listed',
  })
  @ApiResponse({
    status: 404,
    description: 'Unknown dataset or a school outside the tenant',
  })
  @ApiResponse({
    status: 409,
    description: 'SYNC.PRELOAD.SCOPE_NARROWED or SYNC.CURSOR.RESYNC_REQUIRED',
  })
  @ApiResponse({ status: 410, description: 'SYNC.LEASE.EXPIRED' })
  @ApiResponse({ status: 422, description: 'SYNC.PRELOAD.CAPACITY' })
  @ApiResponse({ status: 503, description: 'OFFLINE.JOURNEY_NOT_ADMITTED' })
  preload(
    @Req() req: AuthenticatedRequest,
    @Param() params: SyncDatasetPreloadParamsDto,
    @Query() query: SyncDatasetPreloadQueryDto,
  ): Promise<SyncDatasetPreloadPage> {
    const tenantId = req.user.tenant_id;
    if (!tenantId) throw new BadRequestException('Tenant context required');
    return this.service.preload(
      {
        datasetId: params.datasetId,
        principalId: req.user.sub,
        tenantId,
        schoolId: query.school_id,
        cursor: query.cursor,
        limit: query.limit,
      },
      new Date(),
    );
  }

  @Post('leases/:leaseId/renew')
  @HttpCode(200)
  @Throttle({ long: { limit: 30, ttl: 60000 } })
  @ApiOperation({
    summary: 'Online-only monotonic renewal of an authorization lease (FR-003)',
  })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Replay key for the shared IdempotencyInterceptor',
  })
  @ApiOkResponse({ type: SyncDatasetLeaseSummaryDto })
  @ApiResponse({
    status: 400,
    description: 'Validation failed or Idempotency-Key missing',
  })
  @ApiResponse({ status: 403, description: 'SYNC.LEASE.REVOKED' })
  @ApiResponse({
    status: 404,
    description: 'Unknown lease, another principal, tenant or school',
  })
  @ApiResponse({ status: 410, description: 'SYNC.LEASE.EXPIRED' })
  @ApiResponse({
    status: 503,
    description: 'SYNC.LEASE.UNAVAILABLE (duration undecided)',
  })
  renew(
    @Req() req: AuthenticatedRequest,
    @Param() params: SyncLeaseRenewParamsDto,
    @Body() dto: SyncLeaseRenewDto,
    @Headers('idempotency-key') key?: string,
    @Headers('x-idempotency-key') legacyKey?: string,
  ): Promise<PreloadLeaseSummary> {
    const tenantId = req.user.tenant_id;
    if (!tenantId) throw new BadRequestException('Tenant context required');
    const idempotencyKey = key ?? legacyKey;
    if (!idempotencyKey || !IDEMPOTENCY_KEY.test(idempotencyKey)) {
      throw new BadRequestException('Idempotency-Key header required');
    }
    return this.service.renewLease(
      params.leaseId,
      req.user.sub,
      tenantId,
      dto.school_id,
      new Date(),
    );
  }
}
