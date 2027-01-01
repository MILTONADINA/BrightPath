import {
  Controller,
  Post,
  Body,
  UseGuards,
  Request,
  UnauthorizedException,
} from '@nestjs/common';
import { ReadOnlySchoolExport } from '../common/decorators/read-only-school-export.decorator';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { GdprService } from './gdpr.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SelfDataExportDto } from './dto/self-data-export.dto';
import { SelfDataErasureDto } from './dto/self-data-erasure.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { exportReplayView } from './gdpr-export-replay-view.helper';

interface AuthenticatedRequest {
  user?: { sub?: string; tenant_id?: string };
}

/**
 * GdprMeController — subject-initiated GDPR data rights.
 *
 * The admin routes on GdprController take an arbitrary body userId and are
 * ADMIN/PRINCIPAL-only, so a data subject could not exercise their own rights.
 * These /gdpr/me/* routes derive the subject from the authenticated JWT
 * (req.user.sub) so a signed-in user can only export/erase their OWN data.
 *
 * @SkipRoles keeps authentication required (SupabaseGuard) but drops the role
 * gate — any authenticated data subject qualifies. Split into its own
 * controller to stay under the controller line-count gate.
 *
 * TODO: add a parent-scoped path so a guardian can exercise rights on behalf
 * of a linked minor (must validate parent-child linkage first).
 */
@ApiTags('GDPR')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('gdpr/me')
@UseGuards(SupabaseGuard, RolesGuard)
export class GdprMeController {
  constructor(private readonly gdprService: GdprService) {}

  @Post('data-export')
  @ReadOnlySchoolExport()
  @SkipRoles()
  @ApiOperation({ summary: "Request an export of the caller's own data" })
  @ReplayedThrough(exportReplayView)
  async requestMyDataExport(
    @Body() dto: SelfDataExportDto,
    @Request() req: AuthenticatedRequest,
  ) {
    const userId = req.user?.sub;
    if (!userId) throw new UnauthorizedException('User not authenticated');
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.gdprService.requestDataExport(
      userId,
      dto.format ?? 'json',
      tenantId,
    );
  }

  @Post('data-erasure')
  @SkipRoles()
  @ApiOperation({
    summary:
      "Request erasure of the caller's own data (opens a review case; nothing is deleted immediately)",
  })
  async requestMyDataErasure(
    @Body() dto: SelfDataErasureDto,
    @Request() req: AuthenticatedRequest,
  ) {
    const userId = req.user?.sub;
    if (!userId) throw new UnauthorizedException('User not authenticated');
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.gdprService.requestSelfDataErasure(
      userId,
      dto.reason ?? null,
      tenantId,
    );
  }
}
