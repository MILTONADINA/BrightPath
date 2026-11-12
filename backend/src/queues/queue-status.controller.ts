import { Controller, Get, UseGuards, Request } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiTags,
  ApiOperation,
  ApiResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { QueueStatusService, QueueStatus } from './queue-status.service';

/**
 * Admin-only durable-queue observability.
 *
 * GET /api/v1/queues/status — pending/processing/failed counts plus the most
 * recent permanent failures (each with its last_error) so silently-dead jobs
 * (receipts, report-cards, SMS, imports) are visible.
 *
 * Scope is decided by the service from the caller's jobs.queue_status.read
 * capability rows: tenant-scoped rows see their tenant/schools; only a global
 * PLATFORM_ADMIN row gets control-plane counts; anything else is 403.
 */
@ApiTags('Queues')
@ApiBearerAuth('supabase-jwt')
@Controller('queues')
export class QueueStatusController {
  constructor(private readonly statusService: QueueStatusService) {}

  @Get('status')
  // FR-011: application rate limit on the shared PostgresThrottlerStorage
  // counter (atomic across Vercel instances, fail-closed); provisional
  // per-route planning value from the cross-spec conventions.
  @Throttle({ medium: { ttl: 10_000, limit: 30 } })
  @ApiOperation({
    summary: 'Queue health: pending/failed counts + last errors',
  })
  // Declare 200 explicitly: adding only the 403 made @nestjs/swagger emit an
  // operation whose ONLY documented response was 403, dropping the success
  // shape from the published contract (and from the generated Dart SDK).
  @ApiResponse({ status: 200, description: 'Queue health snapshot' })
  @ApiResponse({ status: 429, description: 'Rate limited' })
  @ApiResponse({
    status: 403,
    description: 'Caller has no tenant context and is not a platform admin',
  })
  @UseGuards(SupabaseGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.OWNER, UserRole.PLATFORM_ADMIN)
  getStatus(@Request() req: RoleScopedRequest): Promise<QueueStatus> {
    // FR-011: @Roles above is only a coarse pre-filter. The service resolves
    // authority from the caller's role ROWS for jobs.queue_status.read and
    // fails closed; no role label or guard-derived scope is passed as authority.
    return this.statusService.getStatus({
      tenantId: req.user?.tenant_id,
      userId: req.user?.sub,
    });
  }
}
