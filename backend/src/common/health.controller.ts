import { Controller, Get, Logger, Res, UseGuards } from '@nestjs/common';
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
import { ReleaseAuthorityProbe } from './decorators/release-authority-probe.decorator';
import { isReleaseRestrictedRuntime } from './guards/release-admission.guard';

const GIT_SHA_PATTERN = /^[0-9a-f]{40}$/i;

function deploymentIdentity(): {
  version: string;
  provider: 'vercel' | 'local';
  valid: boolean;
} {
  const candidate = process.env.VERCEL_GIT_COMMIT_SHA?.trim();
  const onVercel =
    process.env.VERCEL === '1' ||
    process.env.VERCEL_ENV !== undefined ||
    candidate !== undefined;
  const commitSha =
    candidate && GIT_SHA_PATTERN.test(candidate)
      ? candidate.toLowerCase()
      : undefined;
  return {
    version: commitSha ?? process.env.npm_package_version?.trim() ?? 'unknown',
    provider: onVercel ? 'vercel' : 'local',
    valid: !onVercel || commitSha !== undefined,
  };
}

/** Health and production-validation endpoints. */
@ApiTags('Health')
@SkipThrottle()
@SkipSubscription()
@Controller('health')
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
  ) {}

  /** Basic health check. */
  @Get()
  @ReleaseAuthorityProbe()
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
  async getDetailedHealth(@Res({ passthrough: true }) res: Response) {
    const checks: Record<string, { status: 'up' | 'down' }> = {};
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
    // INV-AUTHZ-028: until the signed operation-level runtime envelope and an
    // owner-approved profile exist, a deployed/production process is alive but
    // deliberately not ready for product traffic. Never let dependency health
    // misrepresent that containment state as release readiness.
    checks.releaseAuthority = {
      status: isReleaseRestrictedRuntime(process.env) ? 'down' : 'up',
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

  /**
   * Full database health check
   */
  @Get('database')
  @ApiBearerAuth('supabase-jwt')
  @ApiOperation({ summary: 'Full database health check' })
  @UseGuards(SupabaseGuard)
  @UseGuards(RolesGuard)
  @Roles(UserRole.PLATFORM_ADMIN)
  async getDatabaseHealth() {
    return buildDatabaseHealthReport(this.prisma, this.logger);
  }
}
