import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';
import { isImpersonatedRequest } from '../common/request-identity';
import { ErrorCode } from '../common/errors/error-codes';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  AlumniOecFlagGate,
  AlumniOecReleaseGuard,
} from './alumni-oec-release.guard';
import {
  domainError,
  principalId,
} from './alumni-onboarding-events-contribution.helper';
import {
  ALUMNI_POLICY_AUDIT,
  type PolicyAuditWriter,
} from './governed-policies/governed-policy-audit';
import {
  ALUMNI_POLICY_PORTS,
  type AlumniPolicyPorts,
  type PolicyActor,
} from './governed-policies/governed-policy.ports';
import { AlumniFeedbackGrantsService } from './governed-policies/feedback-grants.service';
import { PolicyWriteResultDto } from './governed-policies/governed-policy.dto';
import { writeView } from './governed-policies/governed-policy-http.helper';
import {
  AlumniFeedbackGrantChoiceDto,
  AlumniFeedbackGrantQueryDto,
  AlumniFeedbackGrantViewDto,
} from './alumni-event-feedback-grant.dto';

/**
 * J176. The participant's own feedback grant: give, withdraw and read it. The
 * authority is the alumnus identity binding to the registration, never a role.
 */
@ApiTags('Alumni event operations')
@ApiBearerAuth('supabase-jwt')
@Controller('alumni/events')
@UseGuards(SupabaseGuard, RolesGuard, AlumniOecReleaseGuard)
@AlumniOecFlagGate('alumni.eventops.enabled')
export class AlumniEventFeedbackGrantController {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(ALUMNI_POLICY_AUDIT) private readonly audit: PolicyAuditWriter,
    @Inject(ALUMNI_POLICY_PORTS) private readonly ports: AlumniPolicyPorts,
  ) {}

  private get service() {
    return new AlumniFeedbackGrantsService({
      prisma: this.prisma,
      audit: this.audit,
      ports: this.ports,
    });
  }

  private actor(req: RoleScopedRequest, organizationId: string): PolicyActor {
    // J176-a: `sub` is the impersonated person; nobody chooses for them.
    if (isImpersonatedRequest(req))
      throw domainError(ErrorCode.ALUMNI_CAPABILITY_MISSING);
    return {
      tenantId: requireTenantId(req.user?.tenant_id),
      organizationId,
      userId: principalId(req),
    };
  }

  @Post(':id/feedback-grant')
  @HttpCode(HttpStatus.OK)
  @SkipRoles()
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Grant or withdraw my own feedback consent' })
  @ProjectedResponse(PolicyWriteResultDto)
  async choose(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) eventId: string,
    @Body()
    {
      organization_id,
      participant_id,
      ...choice
    }: AlumniFeedbackGrantChoiceDto,
  ): Promise<PolicyWriteResultDto> {
    return writeView(
      await this.service.choose(this.actor(req, organization_id), {
        ...choice,
        eventId,
        participantId: participant_id,
      }),
    );
  }

  @Get(':id/feedback-grant')
  @SkipRoles()
  @ApiOperation({ summary: 'My feedback grant in force' })
  @ProjectedResponse(AlumniFeedbackGrantViewDto)
  current(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) eventId: string,
    @Query() query: AlumniFeedbackGrantQueryDto,
  ): Promise<AlumniFeedbackGrantViewDto> {
    return this.service.currentGrant(this.actor(req, query.organization_id), {
      eventId,
      participantId: query.participant_id,
    });
  }
}
