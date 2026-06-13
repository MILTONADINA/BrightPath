import { Controller, Get, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { QueueStatusService, QueueStatus } from './queue-status.service';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

/**
 * Admin-only durable-queue observability.
 *
 * GET /api/v1/queues/status — pending/processing/failed counts plus the most
 * recent permanent failures (each with its last_error) so silently-dead jobs
 * (receipts, report-cards, SMS, imports) are visible. Tenant-scoped.
 */
@ApiTags('Queues')
@SkipThrottle()
@Controller('queues')
export class QueueStatusController {
  constructor(private readonly statusService: QueueStatusService) {}

  @Get('status')
  @ApiOperation({
    summary: 'Queue health: pending/failed counts + last errors',
  })
  @UseGuards(SupabaseGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.OWNER, UserRole.PLATFORM_ADMIN)
  getStatus(@Request() req: AuthenticatedRequest): Promise<QueueStatus> {
    return this.statusService.getStatus(req.user.tenant_id);
  }
}
