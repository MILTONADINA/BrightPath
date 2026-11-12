import { Body, Controller, HttpCode, HttpStatus, Inject, Param, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOperation,
  ApiResponse,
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
import { AlumniOecFlagGate, AlumniOecReleaseGuard } from './alumni-oec-release.guard';
import { ALUMNI_EVENT_OPS_PORTS, type AlumniEventOpsPorts } from './alumni-event-ops.ports';
import { resolveStaffActor } from './alumni-onboarding-events-contribution.helper';
import {
  AlumniEventThanksComposeResponseDto,
  AlumniEventThanksDispatchResponseDto,
  type AlumniEventThanksPorts,
  composeEventThanks,
  dispatchEventThanks,
  UNCONFIGURED_THANKS_CONTENT_PORTS,
} from './alumni-event-thanks.helper';
import {
  AlumniEventOpsChildParamDto,
  AlumniEventOpsEventParamDto,
  AlumniEventOpsIntentDto,
  AlumniEventOpsThanksDto,
} from './dto/alumni-event-operations.dto';

/**
 * Feature 48 FR-014 / US-48.9: compose and dispatch an event thank-you under
 * separate author and dispatcher authority. Compiled but unadmitted: the
 * release guard answers RELEASE.OPERATION.DISABLED until a signed profile
 * enables `alumni.eventops.enabled`; grants are deny-by-default
 * (OWNER-GRANT-001) and the event/content ports are unconfigured, so both
 * routes refuse even past the flag. Effectful calls carry `Idempotency-Key`
 * (global IdempotencyInterceptor) plus a body `intent_id`.
 */
@ApiTags('Alumni event operations')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'ALUMNI.CAPABILITY.MISSING or ALUMNI.EVENT.SEPARATION_REQUIRED' })
@ApiNotFoundResponse({ description: 'RELEASE.OPERATION.DISABLED, or the event/thank-you is out of scope' })
@ApiConflictResponse({ description: 'ALUMNI.VERSION.STALE (stale dispatch) or ALUMNI.INTENT.REUSED' })
@ApiUnprocessableEntityResponse({
  description: 'ALUMNI.CONSENT.MISSING, ALUMNI.FIELD.NOT_PERMITTED (content not approved) or ALUMNI.PROVIDER.UNADMITTED',
})
@ApiTooManyRequestsResponse({ description: 'Rate limited (Retry-After)' })
@Controller('alumni/events')
@UseGuards(SupabaseGuard, RolesGuard, AlumniOecReleaseGuard)
@AlumniOecFlagGate('alumni.eventops.enabled')
export class AlumniEventThanksController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(ALUMNI_OEC_GRANT_RESOLVER) private readonly grants: AlumniOecGrantResolver,
    @Inject(ALUMNI_EVENT_OPS_PORTS) private readonly events: AlumniEventOpsPorts,
  ) {}

  private ports(): AlumniEventThanksPorts {
    return { events: this.events, content: UNCONFIGURED_THANKS_CONTENT_PORTS, grants: this.grants };
  }

  @Post(':id/thanks')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation({
    summary: 'Compose minimum approved thank-you content for a server-derived eligible recipient (alumni.event.thanks.author)',
  })
  @ApiResponse({ status: 201, type: AlumniEventThanksComposeResponseDto })
  async compose(
    @Param() params: AlumniEventOpsEventParamDto,
    @Body() body: AlumniEventOpsThanksDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniEventThanksComposeResponseDto> {
    const actor = await resolveStaffActor(req, body.organization_id, this.grants);
    return composeEventThanks({ prisma: this.prisma, audit: this.audit }, this.ports(), actor, params.id, body);
  }

  @Post(':id/thanks/:childId/dispatch')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation({
    summary: 'Dispatch a composed thank-you as a separate dispatcher; every authority and consent is re-checked (alumni.event.thanks.dispatch)',
  })
  @ApiResponse({ status: 200, type: AlumniEventThanksDispatchResponseDto })
  async dispatch(
    @Param() params: AlumniEventOpsChildParamDto,
    @Body() body: AlumniEventOpsIntentDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniEventThanksDispatchResponseDto> {
    const actor = await resolveStaffActor(req, body.organization_id, this.grants);
    return dispatchEventThanks(
      { prisma: this.prisma, audit: this.audit },
      this.ports(),
      actor,
      params.id,
      params.childId,
      body,
    );
  }
}
