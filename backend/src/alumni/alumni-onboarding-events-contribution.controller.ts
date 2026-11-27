import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Put,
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
import type { RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SkipRoles } from '../auth/skip-roles.decorator';
import {
  ALUMNI_OEC_GRANT_RESOLVER,
  type AlumniOecGrantResolver,
} from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import { AlumniOecFlagGate, AlumniOecReleaseGuard } from './alumni-oec-release.guard';
import { principalId, resolveStaffActor } from './alumni-onboarding-events-contribution.helper';
import { issueInvitation, UNCONFIGURED_ONBOARDING_PORTS } from './alumni-onboarding-invitation.helper';
import {
  acceptInvitation,
  putFieldPublication,
  UNCONFIGURED_PROFILE_CONSENT_PORTS,
} from './alumni-onboarding-binding.helper';
import {
  AlumniOnboardAcceptInvitationDto,
  AlumniOnboardBindingResultDto,
  AlumniOnboardFieldParamDto,
  AlumniOnboardFieldPublicationDto,
  AlumniOnboardInvitationResultDto,
  AlumniOnboardIssueInvitationDto,
} from './dto/alumni-onboarding-events-contribution.dto';
import { requireTenantId } from '../common/require-tenant-id';

/**
 * Feature 48 onboarding (FR-001..FR-004). Every route is compiled but
 * unadmitted: the release guard answers RELEASE.OPERATION.DISABLED until a
 * signed profile enables `alumni.onboarding.enabled`. Eligibility creation has
 * no route at all (server job only).
 */
@ApiTags('Alumni onboarding')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@ApiNotFoundResponse({ description: 'RELEASE.OPERATION.DISABLED or out of scope' })
@Controller('alumni')
@UseGuards(SupabaseGuard, RolesGuard, AlumniOecReleaseGuard)
@AlumniOecFlagGate('alumni.onboarding.enabled')
export class AlumniOnboardingEventsContributionController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(ALUMNI_OEC_GRANT_RESOLVER) private readonly grants: AlumniOecGrantResolver,
  ) {}

  @Post('invitations')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Issue an alumni invitation to a verified destination (alumni.invite)' })
  @ApiResponse({ status: 201, type: AlumniOnboardInvitationResultDto })
  async issue(@Body() body: AlumniOnboardIssueInvitationDto, @Req() req: RoleScopedRequest) {
    const actor = await resolveStaffActor(req, body.organization_id, this.grants);
    return issueInvitation(
      { prisma: this.prisma, audit: this.audit },
      UNCONFIGURED_ONBOARDING_PORTS,
      actor,
      body,
    );
  }

  @Post('invitations/accept')
  @HttpCode(HttpStatus.OK)
  @SkipRoles()
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Accept an invitation through the identity ceremony and bind identity' })
  @ApiResponse({ status: 200, type: AlumniOnboardBindingResultDto })
  accept(@Body() body: AlumniOnboardAcceptInvitationDto, @Req() req: RoleScopedRequest) {
    return acceptInvitation({ prisma: this.prisma, audit: this.audit }, UNCONFIGURED_ONBOARDING_PORTS, {
      tenantId: requireTenantId(req.user?.tenant_id),
      principalId: principalId(req),
      secret: body.invitation_secret,
      ceremonyEvidenceRef: body.ceremony_evidence_ref,
      intentId: body.intent_id,
    });
  }

  @Put('me/field-publications/:field')
  @SkipRoles()
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Supply one field with its audience and purpose choices (default private)' })
  @ApiResponse({ status: 200, description: 'Choice recorded; exposure beyond PRIVATE awaits review' })
  putField(
    @Param() params: AlumniOnboardFieldParamDto,
    @Body() body: AlumniOnboardFieldPublicationDto,
    @Req() req: RoleScopedRequest,
  ) {
    return putFieldPublication({ prisma: this.prisma, audit: this.audit }, UNCONFIGURED_PROFILE_CONSENT_PORTS, {
      tenantId: requireTenantId(req.user?.tenant_id),
      organizationId: body.organization_id,
      principalId: principalId(req),
      field: params.field,
      value: body.value,
      audience: body.audience,
      purposes: body.purposes,
      intentId: body.intent_id,
      expectedVersion: body.expected_version ?? 0,
    });
  }
}
