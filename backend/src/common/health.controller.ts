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
