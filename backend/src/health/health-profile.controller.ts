import { Controller, Get, Param, Req, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { HealthProfileService } from './health-profile.service';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

const HEALTH_ROLES = [
  UserRole.ADMIN,
  UserRole.NURSE,
  UserRole.PRINCIPAL,
] as const;

/** Aggregated per-student health profile (clinic + immunizations + medical). */
@ApiTags('Health')
@ApiBearerAuth('supabase-jwt')
@Controller('health')
@UseGuards(SupabaseGuard, RolesGuard)
export class HealthProfileController {
  constructor(private readonly service: HealthProfileService) {}

  @Get('students/:studentId/profile')
  @Roles(...HEALTH_ROLES)
  @ApiOperation({
    summary: "A student's aggregated health profile",
    description:
      'Clinic visits, immunization records, and medical record for one student.',
  })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  getProfile(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.getProfile(req.user.sub, studentId);
  }
}
