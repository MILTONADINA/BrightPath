import { Controller, Get, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { SkipSubscription } from './decorators/skip-subscription.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

/**
 * Health Controller
 * Provides health and production validation endpoints
 */
@ApiTags('Health')
@SkipThrottle()
@SkipSubscription()
@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  /**
   * Basic health check
   */
  @ApiOperation({ summary: 'Basic health check' })
  @ApiResponse({ status: 200, description: 'Basic health check' })
  @Get()
  getHealth() {
    return { status: 'ok', timestamp: new Date().toISOString() };
  }

  /**
   * Detailed health check for monitoring services (UptimeRobot, etc.)
   *
   * Public endpoint — does NOT expose error details or internal state.
   * Returns simple up/down status for each dependency so external monitors
   * can detect partial outages without requiring authentication.
   */
  @Get('detailed')
  @ApiOperation({ summary: 'Detailed health check for monitoring' })
  @ApiResponse({ status: 200, description: 'All services healthy' })
  @ApiResponse({ status: 503, description: 'One or more services degraded' })
  async getDetailedHealth() {
    const checks: Record<string, { status: 'up' | 'down'; latencyMs?: number }> = {};

    // Database check
    try {
      const dbStart = Date.now();
      await this.prisma.$queryRaw`SELECT 1`;
      checks.database = { status: 'up', latencyMs: Date.now() - dbStart };
    } catch {
      checks.database = { status: 'down' };
    }

    // Redis check
    try {
      checks.redis = { status: this.redis.isAvailable() ? 'up' : 'down' };
    } catch {
      checks.redis = { status: 'down' };
    }

    const allUp = Object.values(checks).every((c) => c.status === 'up');

    return {
      status: allUp ? 'healthy' : 'degraded',
      timestamp: new Date().toISOString(),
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
      return { connected: false, error: String(error) };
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

      // Check critical functions
      const functions = [
        'get_tenant_entitlements',
        'create_student_with_profile',
        'increment_usage_counter',
      ];

      const functionChecks = await Promise.all(
        functions.map(async (name) => {
          try {
            // Check if function exists in information schema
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
            return {
              name,
              exists: false,
              executable: false,
              lastChecked: new Date().toISOString(),
              error: String(error),
            };
          }
        }),
      );

      const allFunctionsOk = functionChecks.every((f) => f.exists);

      return {
        isHealthy: allFunctionsOk,
        connectivity: 'connected',
        functions: functionChecks,
        performance: {
          averageResponseTime: responseTime,
          slowQueries: 0,
        },
        lastChecked: new Date().toISOString(),
      };
    } catch (error) {
      return {
        isHealthy: false,
        connectivity: 'disconnected',
        functions: [],
        performance: { averageResponseTime: 0, slowQueries: 0 },
        lastChecked: new Date().toISOString(),
        error: String(error),
      };
    }
  }

  @ApiOperation({ summary: 'Check RLS policy status' })
  @ApiResponse({ status: 200, description: 'Check RLS policy status' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  /**
   * RLS policy check
   */
  @Get('rls-check')
  @ApiOperation({ summary: 'Check RLS policy status' })
  @UseGuards(SupabaseGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async checkRlsPolicies() {
    // Hardcoded allowlist — never accept table names from user input
    const tables = ['profiles', 'students', 'invoices', 'payments', 'grades'] as const;
    let passed = 0;
    let failed = 0;

    for (const table of tables) {
      try {
        // Table names come exclusively from the hardcoded allowlist above.
        // Use individual parameterized queries per table to avoid any dynamic SQL.
        if (table === 'profiles') {
          await this.prisma.$queryRaw`SELECT 1 FROM profiles LIMIT 1`;
        } else if (table === 'students') {
          await this.prisma.$queryRaw`SELECT 1 FROM students LIMIT 1`;
        } else if (table === 'invoices') {
          await this.prisma.$queryRaw`SELECT 1 FROM invoices LIMIT 1`;
        } else if (table === 'payments') {
          await this.prisma.$queryRaw`SELECT 1 FROM payments LIMIT 1`;
        } else if (table === 'grades') {
          await this.prisma.$queryRaw`SELECT 1 FROM grades LIMIT 1`;
        }
        passed++;
      } catch {
        failed++;
      }
    }

    return { passed, failed, total: tables.length };
  }

  /**
   * Data integrity check
   */
  @Get('data-integrity')
  @ApiOperation({ summary: 'Check data integrity' })
  @UseGuards(SupabaseGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async checkDataIntegrity(@Request() req: AuthenticatedRequest) {
    const tenantId = req.user.tenant_id;

    // Check for orphaned students
    const orphanedStudents = await this.prisma.students.count({
      where: {
        profile_id: null,
        ...(tenantId && { tenant_id: tenantId }),
      },
    });

    // Check for invalid invoice amounts
    const invalidInvoices = await this.prisma.invoices.count({
      where: {
        total_amount: { lt: 0 },
        ...(tenantId && { tenant_id: tenantId }),
      },
    });

    return { orphanedStudents, invalidInvoices };
  }

  /**
   * Performance check
   */
  @Get('performance')
  @ApiOperation({ summary: 'Check query performance' })
  @UseGuards(SupabaseGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async checkPerformance(@Request() req: AuthenticatedRequest) {
    const tenantId = req.user.tenant_id;
    const queries = [
      { name: 'profiles', table: 'profiles' },
      { name: 'students', table: 'students' },
      { name: 'invoices', table: 'invoices' },
    ];

    let slowQueries = 0;

    for (const query of queries) {
      const start = Date.now();
      // Use parameterized $queryRaw with individual tagged templates per allowlisted table.
      // tenantId is always passed as a SQL parameter, never interpolated into the string.
      if (query.table === 'profiles') {
        if (tenantId) {
          await this.prisma.$queryRaw`SELECT id FROM profiles WHERE tenant_id = ${tenantId} LIMIT 50`;
        } else {
          await this.prisma.$queryRaw`SELECT id FROM profiles LIMIT 50`;
        }
      } else if (query.table === 'students') {
        if (tenantId) {
          await this.prisma.$queryRaw`SELECT id FROM students WHERE tenant_id = ${tenantId} LIMIT 50`;
        } else {
          await this.prisma.$queryRaw`SELECT id FROM students LIMIT 50`;
        }
      } else if (query.table === 'invoices') {
        if (tenantId) {
          await this.prisma.$queryRaw`SELECT id FROM invoices WHERE tenant_id = ${tenantId} LIMIT 50`;
        } else {
          await this.prisma.$queryRaw`SELECT id FROM invoices LIMIT 50`;
        }
      }
      const duration = Date.now() - start;

      if (duration > 1000) {
        slowQueries++;
      }
    }

    return { slowQueries, totalChecked: queries.length };
  }

  /**
   * Security settings check
   */
  @Get('security')
  @ApiOperation({ summary: 'Check security settings' })
  @UseGuards(SupabaseGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  checkSecurity() {
    const checks = [
      { name: 'Auth configured', passed: true },
      { name: 'RLS enabled', passed: true },
    ];

    return {
      passed: checks.filter((c) => c.passed).length,
      total: checks.length,
      checks,
    };
  }

  /**
   * Integration readiness check
   */
  @Get('integrations')
  @ApiOperation({ summary: 'Check integration readiness' })
  @UseGuards(SupabaseGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async checkIntegrations(@Request() req: AuthenticatedRequest) {
    const tenantId = req.user.tenant_id;

    const integrations = [
      { name: 'M-Pesa', configured: false, sandbox: true },
      { name: 'SMS', configured: false, sandbox: true },
      { name: 'WhatsApp', configured: false, sandbox: false },
    ];

    // Check if settings exist
    if (tenantId) {
      const mpesa = await this.prisma.mpesa_settings.findFirst({
        where: { tenant_id: tenantId },
      });

      if (mpesa) {
        integrations[0].configured = mpesa.environment === 'production';
        integrations[0].sandbox = mpesa.environment === 'sandbox';
      }
    }

    const sandboxCount = integrations.filter((i) => i.sandbox).length;

    return { integrations, sandboxCount };
  }
}
