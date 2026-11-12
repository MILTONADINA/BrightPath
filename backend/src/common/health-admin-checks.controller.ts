import { Controller, Get, UseGuards, Request } from '@nestjs/common';
import { ApiBearerAuth, ApiTags, ApiOperation } from '@nestjs/swagger';
import { SkipSubscription } from './decorators/skip-subscription.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { inspectRlsControls } from './health-rls-diagnostic.helper';
import { ProjectedResponse } from './validation/response-projection';
import * as R from './dto/health-admin-response.dto';

const SECURITY_RLS_TABLES = [
  'profiles',
  'students',
  'invoices',
  'payments',
  'grades',
] as const;

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

/**
 * Health Admin Checks Controller (split from HealthAdminController)
 * Security and integration readiness endpoints.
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
export class HealthAdminChecksController {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Security settings check
   */
  @Get('security')
  @ApiOperation({ summary: 'Check security settings' })
  @ProjectedResponse(R.ApiDtoErrorsSecurityCheckResponseDto)
  @UseGuards(SupabaseGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async checkSecurity() {
    const rls = await inspectRlsControls(this.prisma, SECURITY_RLS_TABLES);
    const checks = [
      { name: 'Auth configured', passed: true },
      {
        name: 'RLS enabled with policies',
        passed: rls.every((check) => check.passed),
        tables: rls,
      },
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
  @ProjectedResponse(R.ApiDtoErrorsIntegrationsResponseDto)
  @UseGuards(SupabaseGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async checkIntegrations(@Request() req: AuthenticatedRequest) {
    const tenantId = req.user.tenant_id;

    const integrations = [
      { name: 'M-Pesa', configured: false, sandbox: true },
      { name: 'SMS', configured: false, sandbox: true },
      { name: 'WhatsApp', configured: false, sandbox: false },
    ];

    if (tenantId) {
      const mpesa = await this.prisma.mpesa_settings.findFirst({
        where: { tenant_id: tenantId },
        // FR-006: read only the column the readiness verdict needs.
        select: { environment: true },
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
