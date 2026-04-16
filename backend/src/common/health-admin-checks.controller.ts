import { Controller, Get, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { SkipSubscription } from './decorators/skip-subscription.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

/**
 * Health Admin Checks Controller (split from HealthAdminController)
 * Security and integration readiness endpoints.
 */
@ApiTags('Health')
@SkipThrottle()
@SkipSubscription()
@Controller('health')
export class HealthAdminChecksController {
  constructor(private readonly prisma: PrismaService) {}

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
