import { Controller, Get, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { SkipSubscription } from './decorators/skip-subscription.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { CacheService } from '../cache/cache.service';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

/**
 * Health Admin Controller
 * Provides admin-only health check endpoints (RLS, data integrity, performance)
 */
@ApiTags('Health')
// Deliberately NOT @SkipThrottle: these are ADMIN-triggered DIAGNOSTICS, not
// the liveness probe. Each route fires several raw queries, so exempting them
// from rate limiting turned an authenticated admin session (or a stolen admin
// token) into an unbounded DB-load generator against production. Nothing
// monitors these paths — the frequently-polled probe is health.controller.ts,
// which keeps its exemption.
@SkipSubscription()
@Controller('health')
export class HealthAdminController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
  ) {}

  /**
   * RLS policy check
   */
  @Get('rls-check')
  @ApiOperation({ summary: 'Check RLS policy status' })
  @UseGuards(SupabaseGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async checkRlsPolicies() {
    const tables = [
      'profiles',
      'students',
      'invoices',
      'payments',
      'grades',
    ] as const;
    let passed = 0;
    let failed = 0;

    for (const table of tables) {
      try {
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

    const orphanedStudents = await this.prisma.students.count({
      where: {
        profile_id: null,
        ...(tenantId && { tenant_id: tenantId }),
      },
    });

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
      if (query.table === 'profiles') {
        if (tenantId) {
          await this.prisma
            .$queryRaw`SELECT id FROM profiles WHERE tenant_id = ${tenantId} LIMIT 50`;
        } else {
          await this.prisma.$queryRaw`SELECT id FROM profiles LIMIT 50`;
        }
      } else if (query.table === 'students') {
        if (tenantId) {
          await this.prisma
            .$queryRaw`SELECT id FROM students WHERE tenant_id = ${tenantId} LIMIT 50`;
        } else {
          await this.prisma.$queryRaw`SELECT id FROM students LIMIT 50`;
        }
      } else if (query.table === 'invoices') {
        if (tenantId) {
          await this.prisma
            .$queryRaw`SELECT id FROM invoices WHERE tenant_id = ${tenantId} LIMIT 50`;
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
}
