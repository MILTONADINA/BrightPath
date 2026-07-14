import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import {
  OfflinePreloadService,
  OfflinePreloadBundle,
} from './offline-preload.service';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

/**
 * Offline preload bundle for the portal/PWA sync service. Staff-only: the
 * bundle carries the tenant's full student roster and recent attendance, so
 * it is restricted to staff surfaces that legitimately see roster-wide data
 * (parents/students never pull the whole tenant here).
 */
@ApiTags('Offline')
@ApiBearerAuth('supabase-jwt')
@Controller('offline')
@UseGuards(SupabaseGuard, RolesGuard)
export class OfflinePreloadController {
  constructor(private readonly service: OfflinePreloadService) {}

  @Get('preload')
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
    summary: 'Tenant-scoped offline data bundle to seed IndexedDB',
  })
  preload(@Req() req: AuthenticatedRequest): Promise<OfflinePreloadBundle> {
    return this.service.preload(req.user.sub);
  }
}
