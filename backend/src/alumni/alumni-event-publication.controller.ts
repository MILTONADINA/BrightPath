import { Body, Controller, HttpCode, HttpStatus, Inject, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  ALUMNI_OEC_GRANT_RESOLVER,
  type AlumniOecGrantResolver,
} from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import { ALUMNI_EVENT_OPS_PORTS, type AlumniEventOpsPorts } from './alumni-event-ops.ports';
import {
  AlumniEventOpsInvitationDispatchResponseDto,
  dispatchEventInvitations,
} from './alumni-event-invitation-dispatch.helper';
import {
  AlumniEventOpsPublicationResponseDto,
  publishEventVersion,
  rejectClientAudienceQuery,
} from './alumni-event-publication.helper';
import { AlumniOecFlagGate, AlumniOecReleaseGuard } from './alumni-oec-release.guard';
import { resolveStaffActor } from './alumni-onboarding-events-contribution.helper';
import {
  AlumniEventOpsDispatchDto,
  AlumniEventOpsEventParamDto,
  AlumniEventOpsIntentDto,
  AlumniEventOpsNoQueryDto,
  AlumniEventOpsVersionParamDto,
} from './dto/alumni-event-operations.dto';

const IDEMPOTENCY_HEADER = {
  name: 'Idempotency-Key',
  required: false,
  description:
    'Optional transport key (global IdempotencyInterceptor); reuse with a different body answers 409 IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
};

/**
 * Feature 48 FR-008 / US-48.5: publish one exact event version to the
 * server-derived audience and dispatch its per-recipient invitations.
 * Unadmitted until `alumni.eventops.enabled` (the release guard answers
 * RELEASE.OPERATION.DISABLED before any domain read); the capability is
 * `alumni.event.publish` from the deny-by-default grant resolver.
 */
@ApiTags('Alumni Events')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'ALUMNI.CAPABILITY.MISSING' })
@ApiNotFoundResponse({ description: 'RELEASE.OPERATION.DISABLED, unknown version or out of scope' })
@ApiBadRequestResponse({ description: 'Unknown field such as audience or an all-alumni filter' })
@ApiConflictResponse({ description: 'ALUMNI.VERSION.STALE, ALUMNI.INTENT.REUSED or idempotency key reuse' })
@ApiUnprocessableEntityResponse({ description: 'ALUMNI.PROVIDER.UNADMITTED or ALUMNI.EVENT.PUBLICATION_INVALID' })
@ApiTooManyRequestsResponse({ description: 'Rate limited' })
@Controller('alumni/events')
@UseGuards(SupabaseGuard, RolesGuard, AlumniOecReleaseGuard)
@AlumniOecFlagGate('alumni.eventops.enabled')
@Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
export class AlumniEventPublicationController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(ALUMNI_OEC_GRANT_RESOLVER) private readonly grants: AlumniOecGrantResolver,
    @Inject(ALUMNI_EVENT_OPS_PORTS) private readonly ports: AlumniEventOpsPorts,
  ) {}

  private get deps() {
    return { prisma: this.prisma, audit: this.audit };
  }

  @Post(':id/versions/:v/publish')
  @HttpCode(HttpStatus.OK)
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiHeader(IDEMPOTENCY_HEADER)
  @ApiOperation({ summary: 'Publish one exact event version to the server-derived audience (alumni.event.publish)' })
  @ApiOkResponse({ type: AlumniEventOpsPublicationResponseDto, description: 'Publication committed with its queued invitations' })
  async publish(
    @Param() params: AlumniEventOpsVersionParamDto,
    @Body() body: AlumniEventOpsIntentDto,
    @Query() query: AlumniEventOpsNoQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniEventOpsPublicationResponseDto> {
    rejectClientAudienceQuery(query);
    const actor = await resolveStaffActor(req, body.organization_id, this.grants);
    return publishEventVersion(this.deps, this.ports, actor, params.id, params.v, body);
  }

  @Post(':id/invitations/dispatch')
  @HttpCode(HttpStatus.OK)
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiHeader(IDEMPOTENCY_HEADER)
  @ApiOperation({ summary: 'Dispatch one bounded batch of queued invitations with a per-recipient consent re-check' })
  @ApiOkResponse({ type: AlumniEventOpsInvitationDispatchResponseDto, description: 'Counts only; never a recipient identifier' })
  async dispatch(
    @Param() params: AlumniEventOpsEventParamDto,
    @Body() body: AlumniEventOpsDispatchDto,
    @Query() query: AlumniEventOpsNoQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniEventOpsInvitationDispatchResponseDto> {
    rejectClientAudienceQuery(query);
    const actor = await resolveStaffActor(req, body.organization_id, this.grants);
    return dispatchEventInvitations(this.deps, this.ports, actor, params.id, body);
  }
}
