import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
} from '@nestjs/swagger';
import {
  OfflinePreloadService,
  OfflinePreloadBundle,
} from './offline-preload.service';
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
  constructor(private readonly service: OfflinePreloadService) {}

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
    summary: 'Organization-scoped offline data bundle to seed IndexedDB',
  })
  @ApiResponse({
    status: 404,
    description: 'RELEASE.OPERATION.DISABLED while no offline journey is admitted',
  })
  preload(@Req() req: AuthenticatedRequest): Promise<OfflinePreloadBundle> {
    // Feature 27 FR-010: preload serves only admitted-journey resources; with
    // no admitted PWA or native journey it is disabled before any read.
    assertPreloadAdmitted();
    return this.service.preload(req.user.sub);
  }
}
