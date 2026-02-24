import { Controller, Post, Body, UseGuards, Req, Param } from '@nestjs/common';
import { IntegrationsService } from './integrations.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../auth/roles.decorator';
import type { AuthenticatedRequest } from '../types/express';

@Controller('integrations')
@UseGuards(SupabaseGuard, RolesGuard)
export class IntegrationsController {
  constructor(private readonly integrationsService: IntegrationsService) {}

  @Post('credentials')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.PLATFORM_ADMIN)
  async saveCredentials(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      type: string;
      provider: string;
      credentials: Record<string, unknown>;
    },
  ) {
    const tenantId = req.user.tenant_id || ''; // Fallback should be handled by guard/user object ideally
    return this.integrationsService.saveCredentials(
      tenantId,
      body.type,
      body.provider,
      body.credentials,
    );
  }

  @Post('test/:type')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.PLATFORM_ADMIN)
  async testConnection(
    @Req() req: AuthenticatedRequest,
    @Param('type') type: string,
    @Body() body: { provider: string; credentials?: Record<string, unknown> },
  ) {
    const tenantId = req.user.tenant_id || '';
    return this.integrationsService.testConnection(
      tenantId,
      type,
      body.provider,
      body.credentials,
    );
  }

  // Optional: Endpoint to get status (is_active) without credentials
  // implementation skipped for now to keep it minimal
}
