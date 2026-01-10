import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
  Request,
} from '@nestjs/common';
import { GdprService } from './gdpr.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

interface AuthenticatedRequest {
  user?: { sub?: string; tenant_id?: string };
}

@Controller('gdpr')
@UseGuards(SupabaseGuard, RolesGuard)
export class GdprController {
  constructor(private readonly gdprService: GdprService) {}

  // ============================================
  // Consents
  // ============================================

  @Get('consents/:userId')
  async findConsentsByUser(
    @Param('userId') userId: string,
    @Request() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.gdprService.findConsentsByUser(userId, tenantId);
  }

  @Post('consents')
  async createConsent(
    @Body() body: { userId: string; consentType: string; granted: boolean },
    @Request() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.gdprService.upsertConsent(
      body.userId,
      body.consentType,
      body.granted,
      tenantId,
    );
  }

  @Patch('consents/:consentId')
  async updateConsent(
    @Param('consentId') consentId: string,
    @Body() body: { granted: boolean },
  ) {
    return this.gdprService.updateConsent(consentId, body.granted);
  }

  // ============================================
  // Data Rights
  // ============================================

  @Post('data-export')
  async requestDataExport(
    @Body() body: { userId: string; format?: string },
    @Request() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.gdprService.requestDataExport(
      body.userId,
      body.format ?? 'json',
      tenantId,
    );
  }

  @Post('data-erasure')
  async requestDataErasure(
    @Body() body: { userId: string; reason?: string },
    @Request() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.gdprService.requestDataErasure(
      body.userId,
      body.reason ?? null,
      tenantId,
    );
  }
}
