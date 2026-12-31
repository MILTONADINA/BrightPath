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
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiResponse,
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
import { resolveStaffActor } from './alumni-onboarding-events-contribution.helper';
import {
  acceptServiceOffer,
  completeServiceOffer,
  scheduleServiceOffer,
} from './alumni-service-contribution.helper';
import {
  AlumniServiceContributionCompleteDto,
  AlumniServiceContributionIdParamDto,
  AlumniServiceContributionIntentDto,
  AlumniServiceContributionScheduleDto,
} from './dto/alumni-service-contribution.dto';
import * as docs from './alumni-service-contributions.swagger';

/**
 * Feature 48 FR-007: the engagement (non-financial) service lifecycle. The
 * in-kind accept and custody-complete routes of feature 44 own
 * `contributions/:id/accept|complete`, so this lifecycle is namespaced under
 * `contributions/:id/engagement/*`. Unadmitted until `alumni.eventops.enabled`.
 */
@ApiTags('Alumni contributions')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@ApiNotFoundResponse({
  description: 'RELEASE.OPERATION.DISABLED or out of scope',
})
@Controller('alumni/contributions')
@UseGuards(SupabaseGuard, RolesGuard, AlumniOecReleaseGuard)
@AlumniOecFlagGate('alumni.eventops.enabled')
@Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
export class AlumniServiceContributionsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(ALUMNI_OEC_GRANT_RESOLVER)
    private readonly grants: AlumniOecGrantResolver,
  ) {}

  private get deps() {
    return { prisma: this.prisma, audit: this.audit };
  }

  @Post(':id/engagement/accept')
  @HttpCode(HttpStatus.OK)
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation({
    summary:
      'Accept an engagement offer as a conflict-checked actor (alumni.contribution.accept)',
  })
  @ApiResponse(docs.ACCEPT_RESPONSE)
  async accept(
    @Param() params: AlumniServiceContributionIdParamDto,
    @Body() body: AlumniServiceContributionIntentDto,
    @Req() req: RoleScopedRequest,
  ) {
    const actor = await resolveStaffActor(
      req,
      body.organization_id,
      this.grants,
    );
    return acceptServiceOffer(this.deps, actor, params.id, body);
  }

  @Post(':id/engagement/schedule')
  @AdmitsSchoolGrant('alumni.contribution.schedule')
  @HttpCode(HttpStatus.OK)
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation({
    summary:
      'Schedule an accepted engagement offer (alumni.contribution.schedule)',
  })
  @ApiResponse(docs.SCHEDULE_RESPONSE)
  async schedule(
    @Param() params: AlumniServiceContributionIdParamDto,
    @Body() body: AlumniServiceContributionScheduleDto,
    @Req() req: RoleScopedRequest,
  ) {
    const actor = await resolveStaffActor(
      req,
      body.organization_id,
      this.grants,
    );
    return scheduleServiceOffer(this.deps, actor, params.id, body);
  }

  @Post(':id/engagement/complete')
  @HttpCode(HttpStatus.OK)
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation({
    summary:
      'Record independent completion evidence (alumni.contribution.verify)',
  })
  @ApiResponse(docs.COMPLETE_RESPONSE)
  async complete(
    @Param() params: AlumniServiceContributionIdParamDto,
    @Body() body: AlumniServiceContributionCompleteDto,
    @Req() req: RoleScopedRequest,
  ) {
    const actor = await resolveStaffActor(
      req,
      body.organization_id,
      this.grants,
    );
    return completeServiceOffer(this.deps, actor, params.id, body);
  }
}
