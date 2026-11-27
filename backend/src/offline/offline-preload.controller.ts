import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiOkResponse,
  ApiNotFoundResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  OfflinePreloadService,
  OfflinePreloadBundle,
} from './offline-preload.service';
import {
  AdmittedEnvelopeSummary,
  OFFLINE_PRELOAD_JOURNEY,
  OfflineEnvelopeAdmissionHelper,
} from './offline-envelope-admission.helper';
import { TypedOfflinePreloadResponseDto } from './dto/typed-offline-envelope.dto';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { OfflineRecoveryOperationGate } from './offline-recovery.helper';
import { OfflineRecoveryReadThrottle } from './offline-recovery-throttle.helper';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { assertPreloadAdmitted } from './offline-boundaries.helper';

/**
 * Offline preload bundle for the portal/PWA sync service. Staff-only: the
 * bundle carries the caller's authorized school rosters and recent attendance,
 * so it is restricted to staff surfaces (parents/students never preload it).
 */
@ApiTags('Offline')
@ApiBearerAuth('supabase-jwt')
@Controller('offline')
@UseGuards(SupabaseGuard, RolesGuard)
export class OfflinePreloadController {
  constructor(
    private readonly service: OfflinePreloadService,
    private readonly envelopes: OfflineEnvelopeAdmissionHelper,
  ) {}

  @Get('preload')
  @OfflineRecoveryOperationGate('offline.preload')
  @OfflineRecoveryReadThrottle()
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.DEPUTY_PRINCIPAL,
    UserRole.DIRECTOR_OF_STUDIES,
    UserRole.REGISTRAR,
    UserRole.HOD,
    UserRole.CLASS_TEACHER,
    UserRole.TEACHER,
  )
  @ApiOperation({
    summary:
      'Organization-scoped offline bundle for an admitted offline envelope',
  })
  @ApiOkResponse({ type: TypedOfflinePreloadResponseDto })
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
  @ApiNotFoundResponse({
    description:
      'RELEASE.OPERATION.DISABLED: no admitted offline journey or envelope (feature 27 FR-010, feature 39 FR-001)',
  })
  async preload(
    @Req() req: AuthenticatedRequest,
  ): Promise<OfflinePreloadBundle & { envelope: AdmittedEnvelopeSummary }> {
    // Feature 27 FR-010: preload serves only admitted-journey resources; with
    // no admitted PWA or native journey it is disabled before any read.
    assertPreloadAdmitted();
    // Feature 39 FR-001: deny before any domain read unless a complete envelope is admitted.
    const envelope = this.envelopes.requireAdmitted(
      OFFLINE_PRELOAD_JOURNEY,
      req.user.sub,
      req.tenantId ?? req.user.tenant_id,
    );
    const bundle = await this.service.preload(req.user.sub);
    return { ...bundle, envelope };
  }
}
