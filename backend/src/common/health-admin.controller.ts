import { Controller, Get, UseGuards, Request } from '@nestjs/common';
import { ApiBearerAuth, ApiTags, ApiOperation } from '@nestjs/swagger';
import { SkipSubscription } from './decorators/skip-subscription.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { CacheService } from '../cache/cache.service';
import { requireHealthAdminTenant } from './health-admin-tenant.helper';
import { inspectRlsControls } from './health-rls-diagnostic.helper';
import {
  organizationRecordScopeWhere,
  requiredOrganizationRecordScopeWhere,
} from './organization-scope.helper';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { ProjectedResponse } from './validation/response-projection';
import * as R from './dto/health-admin-response.dto';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

/**
 * Health Admin Controller
 * Provides admin-only health check endpoints (RLS, data integrity, performance)
 */
@ApiTags('Health')
@ApiBearerAuth('supabase-jwt')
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
  @ProjectedResponse(R.ApiDtoErrorsRlsCheckResponseDto)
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
    const checks = await inspectRlsControls(this.prisma, tables);
    const passed = checks.filter((check) => check.passed).length;
    return {
      passed,
      failed: checks.length - passed,
      total: checks.length,
      checks,
    };
  }

  /**
   * Data integrity check
   */
  @Get('data-integrity')
  @ApiOperation({ summary: 'Check data integrity' })
  @ProjectedResponse(R.ApiDtoErrorsDataIntegrityResponseDto)
  @UseGuards(SupabaseGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async checkDataIntegrity(@Request() req: RoleScopedRequest) {
    const tenantId = requireHealthAdminTenant(req);
    const scope = req.organizationScope ?? {
      tenantWide: false,
      organizationIds: [],
    };
    // students.organization_id is REQUIRED; invoices.organization_id is nullable.
    const studentWhere = requiredOrganizationRecordScopeWhere(scope);
    const organizationWhere = organizationRecordScopeWhere(scope);

    const orphanedStudents = await this.prisma.students.count({
      where: {
        profile_id: null,
        tenant_id: tenantId,
        ...studentWhere,
      },
    });

    const invalidInvoices = await this.prisma.invoices.count({
      where: {
        total_amount: { lt: 0 },
        tenant_id: tenantId,
        ...organizationWhere,
      },
    });

    return { orphanedStudents, invalidInvoices };
  }

  /**
   * Performance check
   */
  @Get('performance')
  @ApiOperation({ summary: 'Check query performance' })
  @ProjectedResponse(R.ApiDtoErrorsQueryPerformanceResponseDto)
  @UseGuards(SupabaseGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async checkPerformance(@Request() req: AuthenticatedRequest) {
    const tenantId = requireHealthAdminTenant(req);
    const queries = [
      { name: 'profiles', table: 'profiles' },
      { name: 'students', table: 'students' },
      { name: 'invoices', table: 'invoices' },
    ];

    let slowQueries = 0;

    for (const query of queries) {
      const start = Date.now();
      if (query.table === 'profiles') {
        await this.prisma
          .$queryRaw`SELECT id FROM profiles WHERE tenant_id = ${tenantId} LIMIT 50`;
      } else if (query.table === 'students') {
        await this.prisma
          .$queryRaw`SELECT id FROM students WHERE tenant_id = ${tenantId} LIMIT 50`;
      } else if (query.table === 'invoices') {
        await this.prisma
          .$queryRaw`SELECT id FROM invoices WHERE tenant_id = ${tenantId} LIMIT 50`;
      }
      const duration = Date.now() - start;

      if (duration > 1000) {
        slowQueries++;
      }
    }

    return { slowQueries, totalChecked: queries.length };
  }
}
