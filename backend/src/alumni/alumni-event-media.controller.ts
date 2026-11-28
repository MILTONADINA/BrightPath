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
import {
  ALUMNI_EVENT_OPS_PORTS,
  type AlumniEventOpsPorts,
} from './alumni-event-ops.ports';
import {
  AlumniOecFlagGate,
  AlumniOecReleaseGuard,
} from './alumni-oec-release.guard';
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
import * as docs from './alumni-event-media.swagger';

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
@ApiNotFoundResponse({
  description: 'RELEASE.OPERATION.DISABLED or out of scope',
})
@ApiConflictResponse({
  description: 'ALUMNI.VERSION.STALE or ALUMNI.INTENT.REUSED',
})
@Controller('alumni/events')
@UseGuards(SupabaseGuard, RolesGuard, AlumniOecReleaseGuard)
@AlumniOecFlagGate('alumni.eventops.enabled')
@Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
export class AlumniEventMediaController {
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

  @Post(':id/media')
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiHeader(docs.IDEMPOTENCY_HEADER)
  @ApiOperation(docs.DRAFT_OPERATION)
  @ApiResponse(docs.DRAFT_RESPONSE)
  async draft(
    @Param() params: AlumniEventOpsEventParamDto,
    @Body() body: AlumniEventOpsMediaDraftDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniEventOpsMediaVersionResponseDto> {
    const actor = await resolveStaffActor(
      req,
      body.organization_id,
      this.grants,
    );
    return draftEventMedia(this.deps, actor, params.id, body);
  }

  @Post(':id/media/:childId/publish')
  @HttpCode(HttpStatus.OK)
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiHeader(docs.IDEMPOTENCY_HEADER)
  @ApiOperation(docs.PUBLISH_OPERATION)
  @ApiResponse(docs.PUBLISH_RESPONSE)
  @ApiUnprocessableEntityResponse(docs.PUBLISH_UNPROCESSABLE)
  async publish(
    @Param() params: AlumniEventOpsChildParamDto,
    @Body() body: AlumniEventOpsMediaPublishDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniEventOpsMediaVersionResponseDto> {
    const actor = await resolveStaffActor(
      req,
      body.organization_id,
      this.grants,
    );
    return publishEventMedia(
      this.deps,
      this.ports,
      actor,
      params.id,
      params.childId,
      body,
    );
  }
}
