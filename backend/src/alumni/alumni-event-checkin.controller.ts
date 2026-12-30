import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  ALUMNI_OEC_GRANT_RESOLVER,
  type AlumniOecGrantResolver,
} from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import {
  AlumniOecFlagGate,
  AlumniOecReleaseGuard,
} from './alumni-oec-release.guard';
import {
  ALUMNI_EVENT_OPS_PORTS,
  type AlumniEventOpsPorts,
} from './alumni-event-ops.ports';
import { resolveStaffActor } from './alumni-onboarding-events-contribution.helper';
import {
  AlumniEventOpsCheckInResponseDto,
  correctCheckIn,
} from './alumni-event-checkin.helper';
import {
  AlumniEventOpsCheckInCorrectionDto,
  AlumniEventOpsChildParamDto,
} from './dto/alumni-event-operations.dto';

/**
 * Feature 48 FR-010 (US-48.6): append-only corrections of check-in evidence.
 * POST :id/check-ins and :id/attendance-decisions duplicated the feature 46
 * event-model routes and were removed (feature 46 owns them; see
 * alumni-event-route-merge.helper.ts).
 * Unadmitted until `alumni.eventops.enabled`; capabilities are deny-by-default
 * (OWNER-GRANT-001). No route here grants media, feedback or messaging.
 */
@ApiTags('Alumni Events')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'ALUMNI.CAPABILITY.MISSING (wrong or revoked operator)',
})
@ApiNotFoundResponse({
  description:
    'RELEASE.OPERATION.DISABLED, or event/participant/evidence out of scope',
})
@ApiConflictResponse({
  description: 'ALUMNI.VERSION.STALE or ALUMNI.INTENT.REUSED',
})
@ApiHeader({
  name: 'Idempotency-Key',
  required: false,
  description:
    'Transport replay key (the body intent_id is the durable domain key)',
})
@Controller('alumni/events')
@UseGuards(SupabaseGuard, RolesGuard, AlumniOecReleaseGuard)
@AlumniOecFlagGate('alumni.eventops.enabled')
@Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
export class AlumniEventCheckInController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(ALUMNI_OEC_GRANT_RESOLVER)
    private readonly grants: AlumniOecGrantResolver,
    @Inject(ALUMNI_EVENT_OPS_PORTS) private readonly ports: AlumniEventOpsPorts,
  ) {}

  private get deps() {
    return { prisma: this.prisma, audit: this.audit };
  }

  @Post(':id/check-ins/:childId/corrections')
  @AdmitsSchoolGrant('alumni.event.operate')
  @HttpCode(HttpStatus.OK)
  @Throttle({ long: { limit: 30, ttl: 60_000 } })
  @ApiOperation({
    summary:
      'Append a correction to check-in evidence (alumni.event.operate); marks dependent decisions for reassessment',
  })
  @ApiOkResponse({
    type: AlumniEventOpsCheckInResponseDto,
    description: 'Correcting item appended; the original is retained',
  })
  async correct(
    @Param() params: AlumniEventOpsChildParamDto,
    @Body() body: AlumniEventOpsCheckInCorrectionDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniEventOpsCheckInResponseDto> {
    const actor = await resolveStaffActor(
      req,
      body.organization_id,
      this.grants,
    );
    return correctCheckIn(this.deps, actor, params.id, params.childId, body);
  }
}
