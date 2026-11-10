import {
  Controller,
  Get,
  Param,
  Req,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { HealthProfileService } from './health-profile.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuditService } from '../audit/audit.service';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

const HEALTH_ROLES = [
  UserRole.ADMIN,
  UserRole.NURSE,
  UserRole.PRINCIPAL,
] as const;

/** Aggregated per-student health profile (clinic + immunizations + medical). */
@ApiTags('Health')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('health')
@UseGuards(SupabaseGuard, RolesGuard)
export class HealthProfileController {
  constructor(
    private readonly service: HealthProfileService,
    private readonly auditService: AuditService,
  ) {}

  @Get('students/:studentId/profile')
  @Roles(...HEALTH_ROLES)
  @ApiOperation({
    summary: "A student's aggregated health profile",
    description:
      'Clinic visits, immunization records, and medical record for one student.',
  })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  async getProfile(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: RoleScopedRequest,
  ) {
    // R72: AWAITED PHI read-audit — getProfile returns the DECRYPTED medical
    // record; this endpoint was the lone health-PHI read with no audit trail
    // (siblings medical-records/clinic-visits both logAwait). Awaited so the
    // row isn't dropped when the serverless instance freezes post-response.
    await this.auditService.logAwait({
      tenantId: requireTenantId(req.user?.tenant_id),
      userId: requireActorId(req.user?.sub),
      action: 'READ',
      resourceType: 'HealthProfile',
      resourceId: studentId,
    });
    return this.service.getProfile(
      requireTenantId(req.user?.tenant_id),
      studentId,
      req.organizationScope,
      requireActorId(req.user?.sub),
    );
  }
}
