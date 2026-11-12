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
import { AlumniOecFlagGate, AlumniOecReleaseGuard } from './alumni-oec-release.guard';
import { resolveStaffActor } from './alumni-onboarding-events-contribution.helper';
import {
  AlumniEventOpsMediaVersionResponseDto,
  draftEventMedia,
  publishEventMedia,
} from './alumni-event-media.helper';
import {
  AlumniEventOpsChildParamDto,
  AlumniEventOpsEventParamDto,
  AlumniEventOpsMediaDraftDto,
  AlumniEventOpsMediaPublishDto,
} from './dto/alumni-event-operations.dto';

const IDEMPOTENCY_HEADER = {
  name: 'Idempotency-Key',
  required: false,
  description: 'Transport replay key (shared IdempotencyInterceptor); intent_id is the domain key',
};

/**
 * Feature 48 FR-012 / US-48.7: draft and publish an event media version.
 * Unadmitted until `alumni.eventops.enabled`; the capability
 * `alumni.event.media.publish` comes only from the (deny-all) grant resolver,
 * never from a role label, attendance or a participant's own consent.
 */
@ApiTags('Alumni event operations')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'ALUMNI.CAPABILITY.MISSING' })
@ApiNotFoundResponse({ description: 'RELEASE.OPERATION.DISABLED or out of scope' })
@ApiConflictResponse({ description: 'ALUMNI.VERSION.STALE or ALUMNI.INTENT.REUSED' })
@Controller('alumni/events')
@UseGuards(SupabaseGuard, RolesGuard, AlumniOecReleaseGuard)
@AlumniOecFlagGate('alumni.eventops.enabled')
@Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
export class AlumniEventMediaController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(ALUMNI_OEC_GRANT_RESOLVER) private readonly grants: AlumniOecGrantResolver,
    @Inject(ALUMNI_EVENT_OPS_PORTS) private readonly ports: AlumniEventOpsPorts,
  ) {}

  private get deps() {
    return { prisma: this.prisma, audit: this.audit };
  }

  @Post(':id/media')
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiHeader(IDEMPOTENCY_HEADER)
  @ApiOperation({ summary: 'Draft an exact event media version (alumni.event.media.publish)' })
  @ApiResponse({ status: 201, type: AlumniEventOpsMediaVersionResponseDto, description: 'Draft recorded (or the committed draft on replay)' })
  async draft(
    @Param() params: AlumniEventOpsEventParamDto,
    @Body() body: AlumniEventOpsMediaDraftDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniEventOpsMediaVersionResponseDto> {
    const actor = await resolveStaffActor(req, body.organization_id, this.grants);
    return draftEventMedia(this.deps, actor, params.id, body);
  }

  @Post(':id/media/:childId/publish')
  @HttpCode(HttpStatus.OK)
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiHeader(IDEMPOTENCY_HEADER)
  @ApiOperation({ summary: 'Publish a drafted media version after re-reading subject consent (alumni.event.media.publish)' })
  @ApiResponse({ status: 200, type: AlumniEventOpsMediaVersionResponseDto, description: 'Published (or the committed version on retry)' })
  @ApiUnprocessableEntityResponse({ description: 'ALUMNI.CONSENT.MISSING: a subject has no current media consent' })
  async publish(
    @Param() params: AlumniEventOpsChildParamDto,
    @Body() body: AlumniEventOpsMediaPublishDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniEventOpsMediaVersionResponseDto> {
    const actor = await resolveStaffActor(req, body.organization_id, this.grants);
    return publishEventMedia(this.deps, this.ports, actor, params.id, params.childId, body);
  }
}
