import {
  Controller,
  Get,
  Inject,
  Logger,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Response } from 'express';
import { SkipSubscription } from './decorators/skip-subscription.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { CacheService } from '../cache/cache.service';
import { buildDatabaseHealthReport } from './health-database.helper';
import { measureReleaseAuthorityInstallation } from './health-release-authority.helper';
import { ReleaseAuthorityProbe } from './decorators/release-authority-probe.decorator';
import { isReleaseRestrictedRuntime } from './guards/release-admission.guard';
import { deploymentIdentity } from './health-deployment.helper';
import type { CronAuthenticationHealthCheck } from './cron-authentication-health.helper';
import {
  ProjectResponseOnto,
  ProjectedResponse,
} from './validation/response-projection';
import * as R from './dto/health-status-response.dto';

/** Injected so this measured module value-imports no unmeasured helper. */
export const CRON_AUTHENTICATION_HEALTH = Symbol('CRON_AUTHENTICATION_HEALTH');

@ApiTags('Health')
@SkipThrottle()
@SkipSubscription()
@Controller('health')
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
    @Inject(CRON_AUTHENTICATION_HEALTH)
    private readonly cronHealth: CronAuthenticationHealthCheck,
  ) {}

  @Get()
  @ReleaseAuthorityProbe()
  @ProjectedResponse(R.ApiDtoErrorsHealthStatusResponseDto)
  getHealth() {
    return { status: 'ok', timestamp: new Date().toISOString() };
  }

  /**
   * Detailed health check for monitoring services (UptimeRobot, etc.)
   */
  @Get('detailed')
  @ReleaseAuthorityProbe()
  @ApiOperation({ summary: 'Detailed health check for monitoring' })
  @ApiResponse({ status: 200, description: 'All services healthy' })
  @ApiResponse({ status: 503, description: 'One or more services degraded' })
  @ProjectResponseOnto(R.ApiDtoErrorsDetailedHealthResponseDto)
  async getDetailedHealth(@Res({ passthrough: true }) res: Response) {
    const checks: Record<string, { status: 'up' | 'down'; finding?: string }> =
      {};
    const deployment = deploymentIdentity();

    try {
      await this.prisma.$queryRaw`SELECT 1`;
      checks.database = { status: 'up' };
    } catch {
      checks.database = { status: 'down' };
    }

    try {
      // This is intentionally named for what it checks: a disposable,
      // process-local cache. It is not evidence that Redis/shared state exists.
      checks.cache = { status: this.cache.isAvailable() ? 'up' : 'down' };
    } catch {
      checks.cache = { status: 'down' };
    }

    // A Vercel deployment without an exact Git identity may be available, but
    // it is not release-verifiable. Fail detailed readiness closed while the
    // basic liveness endpoint remains available for diagnosis.
    checks.artifact = { status: deployment.valid ? 'up' : 'down' };
    checks.cron = this.cronHealth();
    // INV-AUTHZ-028 / RELEASE-AUTH-AC-005: containment reports what it
    // actually holds. The boot verifier re-measures the pinned policy, the
    // eight TCB components, the installation receipt, the build identity and
    // the durable record, and only that fully installed authority is ready; an
    // unavailable component is named by its mapped readiness code. A runtime
    // that installs nothing is alive but not ready for product traffic.
    const authority = await measureReleaseAuthorityInstallation(this.prisma);
    checks.releaseAuthority = authority.installed
      ? { status: 'up' }
      : {
          status: isReleaseRestrictedRuntime(process.env) ? 'down' : 'up',
          finding: authority.finding,
        };

    const allUp = Object.values(checks).every((c) => c.status === 'up');
    const availabilityChecks = [checks.database, checks.cache];
    const allDown = availabilityChecks.every((c) => c.status === 'down');
    const status = allDown ? 'unhealthy' : allUp ? 'healthy' : 'degraded';
    if (status !== 'healthy') res.status(503); // 503-on-degraded contract
    return {
      status,
      version: deployment.version,
      provider: deployment.provider,
      uptime: Math.floor(process.uptime()),
      checks,
    };
  }

  /**
   * Database connectivity check — guarded to prevent information disclosure
   */
  @Get('database/connectivity')
  @ApiBearerAuth('supabase-jwt')
  @ApiOperation({ summary: 'Database connectivity check' })
  @ProjectedResponse(R.ApiDtoErrorsDatabaseConnectivityResponseDto)
  @UseGuards(SupabaseGuard)
  async getDatabaseConnectivity() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { connected: true };
    } catch (error) {
      this.logger.error('Database connectivity check failed', error);
      return { connected: false };
    }
  }

  @Get('database')
  @ApiBearerAuth('supabase-jwt')
  @ApiOperation({ summary: 'Full database health check' })
  @ProjectedResponse(R.ApiDtoErrorsDatabaseHealthResponseDto)
  @UseGuards(SupabaseGuard)
  @UseGuards(RolesGuard)
  @Roles(UserRole.PLATFORM_ADMIN)
  async getDatabaseHealth() {
    return buildDatabaseHealthReport(this.prisma, this.logger);
  }
}
