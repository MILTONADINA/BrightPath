import { Controller, Get, Logger, Res, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Response } from 'express';
import { SkipSubscription } from './decorators/skip-subscription.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { CacheService } from '../cache/cache.service';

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

  /**
   * Basic health check
   */
  @Get()
  getHealth() {
    return { status: 'ok', timestamp: new Date().toISOString() };
  }

  /**
   * Detailed health check for monitoring services (UptimeRobot, etc.)
   */
  @Get('detailed')
  @ApiOperation({ summary: 'Detailed health check for monitoring' })
  @ApiResponse({ status: 200, description: 'All services healthy' })
  @ApiResponse({ status: 503, description: 'One or more services degraded' })
  async getDetailedHealth(@Res({ passthrough: true }) res: Response) {
    const checks: Record<string, { status: 'up' | 'down' }> = {};

    try {
      await this.prisma.$queryRaw`SELECT 1`;
      checks.database = { status: 'up' };
    } catch {
      checks.database = { status: 'down' };
    }

    try {
      // Cache health. Key kept as `redis` for backwards-compatible contract;
      // now backed by the in-process CacheService (Render→Vercel Phase 3).
      checks.redis = { status: this.cache.isAvailable() ? 'up' : 'down' };
    } catch {
      checks.redis = { status: 'down' };
    }

    const allUp = Object.values(checks).every((c) => c.status === 'up');
    const allDown = Object.values(checks).every((c) => c.status === 'down');
    const status = allDown ? 'unhealthy' : allUp ? 'healthy' : 'degraded';
    if (status !== 'healthy') res.status(503); // 503-on-degraded contract
    return {
      status,
      version: process.env.npm_package_version || 'unknown',
      uptime: Math.floor(process.uptime()),
      checks,
    };
  }

  /**
   * Database connectivity check — guarded to prevent information disclosure
   */
  @Get('database/connectivity')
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
  @ApiOperation({ summary: 'Full database health check' })
  @UseGuards(SupabaseGuard)
  async getDatabaseHealth() {
    try {
      const startTime = Date.now();
      await this.prisma.$queryRaw`SELECT 1`;
      const responseTime = Date.now() - startTime;

      const functions = [
        'get_tenant_entitlements',
        'create_student_with_profile',
        'increment_usage_counter',
      ];

      const functionChecks = await Promise.all(
        functions.map(async (name) => {
          try {
            const result = await this.prisma.$queryRaw<
              Array<{ exists: boolean }>
            >`
              SELECT EXISTS (
                SELECT 1 FROM pg_proc WHERE proname = ${name}
              ) as exists
            `;
            return {
              name,
              exists: result?.[0]?.exists ?? false,
              executable: true,
              lastChecked: new Date().toISOString(),
            };
          } catch (error) {
            this.logger.error(`DB function check failed: ${name}`, error);
            return {
              name,
              exists: false,
              executable: false,
              lastChecked: new Date().toISOString(),
            };
          }
        }),
      );

      const allFunctionsOk = functionChecks.every((f) => f.exists);

      return {
        isHealthy: allFunctionsOk,
        connectivity: 'connected',
        functions: functionChecks,
        performance: { averageResponseTime: responseTime, slowQueries: 0 },
        lastChecked: new Date().toISOString(),
      };
    } catch (error) {
      this.logger.error('Database health check failed', error);
      return {
        isHealthy: false,
        connectivity: 'disconnected',
        functions: [],
        performance: { averageResponseTime: 0, slowQueries: 0 },
        lastChecked: new Date().toISOString(),
      };
    }
  }
}
