import {
  Controller,
  ForbiddenException,
  Get,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { holdsOfflineRecoveryCapability } from '../common/capabilities/offline-recovery.capabilities';
import { OFFLINE_RECOVERY_POLICY_INPUT } from '../common/graph-offline-recovery-policy-helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  OfflineRecoveryAdmissionPageDto,
  OfflineRecoveryAdmissionQueryDto,
  OfflineRecoveryBoundaryDto,
} from './dto/offline-recovery.dto';
import {
  offlineRecoveryBoundaryForActor,
  pageOfflineRecoveryAdmissions,
} from './offline-recovery.helper';

/**
 * BPA-OFFLINE-RECOVERY read surface (features/feature-28-offline-recovery.md).
 *
 * - GET /offline/recovery/boundary: FR-006 boundary statement for the caller's
 *   server-derived profile (FR-005). In FIRST_SCHOOL_PORTAL_V1 it says "none".
 *   It names only the caller's own profile, never another profile.
 * - GET /offline/recovery/admissions: operator read of admitted tuples
 *   (operation ids and cohort ids only). Needs the audit/ops capability, which
 *   is deny-by-default until OWNER-GRANT-001 is decided.
 *
 * Neither route has a write path; admission changes only through the signed
 * release profile (ADR-007).
 */
@ApiTags('Offline')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@Controller('offline/recovery')
@UseGuards(SupabaseGuard, RolesGuard)
export class OfflineRecoveryController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('boundary')
  @SkipRoles()
  @Throttle({ long: { limit: 30, ttl: 60_000 } })
  @ApiOperation({
    summary: "Offline-recovery boundary statement for the caller's profile",
  })
  @ApiOkResponse({ type: OfflineRecoveryBoundaryDto })
  boundary(
    @Req() req: AuthenticatedRequest,
  ): Promise<OfflineRecoveryBoundaryDto> {
    return offlineRecoveryBoundaryForActor(
      this.prisma,
      req.user?.tenant_id,
      req.user?.sub,
    );
  }

  @Get('admissions')
  @SkipRoles()
  @Throttle({ long: { limit: 30, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Operator read of admitted offline-recovery tuples',
  })
  @ApiOkResponse({ type: OfflineRecoveryAdmissionPageDto })
  @ApiForbiddenResponse({ description: 'Audit/ops capability required' })
  admissions(
    @Req() req: AuthenticatedRequest,
    @Query() query: OfflineRecoveryAdmissionQueryDto,
  ): OfflineRecoveryAdmissionPageDto {
    if (
      !holdsOfflineRecoveryCapability(
        req.userRoles,
        'offline_recovery.admission.read',
      )
    ) {
      throw new ForbiddenException('Audit/ops capability required');
    }
    return pageOfflineRecoveryAdmissions(
      OFFLINE_RECOVERY_POLICY_INPUT,
      query.limit,
      query.cursor,
      new Date(),
    );
  }
}
