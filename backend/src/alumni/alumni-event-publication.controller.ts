import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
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
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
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
  AlumniEventOpsInvitationDispatchResponseDto,
  dispatchEventInvitations,
} from './alumni-event-invitation-dispatch.helper';
import { rejectClientAudienceQuery } from './alumni-event-publication.helper';
import {
  AlumniOecFlagGate,
  AlumniOecReleaseGuard,
} from './alumni-oec-release.guard';
import { resolveStaffActor } from './alumni-onboarding-events-contribution.helper';
import {
  AlumniEventOpsDispatchDto,
  AlumniEventOpsEventParamDto,
  AlumniEventOpsNoQueryDto,
} from './dto/alumni-event-operations.dto';

const IDEMPOTENCY_HEADER = {
  name: 'Idempotency-Key',
  required: false,
  description:
    'Optional transport key (global IdempotencyInterceptor); reuse with a different body answers 409 IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
};

/**
 * Feature 48 FR-008 / US-48.5: dispatch per-recipient invitations of a
 * publication. POST :id/versions/:v/publish duplicated the feature 46
 * `:version/publish` route and was removed (feature 46 owns it; see
 * alumni-event-route-merge.helper.ts).
 * Unadmitted until `alumni.eventops.enabled` (the release guard answers
 * RELEASE.OPERATION.DISABLED before any domain read); the capability is
 * `alumni.event.publish` from the deny-by-default grant resolver.
 */
@ApiTags('Alumni Events')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'ALUMNI.CAPABILITY.MISSING' })
@ApiNotFoundResponse({
  description: 'RELEASE.OPERATION.DISABLED, unknown version or out of scope',
})
@ApiBadRequestResponse({
  description: 'Unknown field such as audience or an all-alumni filter',
})
@ApiConflictResponse({
  description:
    'ALUMNI.VERSION.STALE, ALUMNI.INTENT.REUSED or idempotency key reuse',
})
@ApiUnprocessableEntityResponse({
  description: 'ALUMNI.PROVIDER.UNADMITTED or ALUMNI.EVENT.PUBLICATION_INVALID',
})
@ApiTooManyRequestsResponse({ description: 'Rate limited' })
@Controller('alumni/events')
@UseGuards(SupabaseGuard, RolesGuard, AlumniOecReleaseGuard)
@AlumniOecFlagGate('alumni.eventops.enabled')
@Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
export class AlumniEventPublicationController {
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

  @Post(':id/invitations/dispatch')
  @AdmitsSchoolGrant('alumni.event.publish')
  @HttpCode(HttpStatus.OK)
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiHeader(IDEMPOTENCY_HEADER)
  @ApiOperation({
    summary:
      'Dispatch one bounded batch of queued invitations with a per-recipient consent re-check',
  })
  @ApiOkResponse({
    type: AlumniEventOpsInvitationDispatchResponseDto,
    description: 'Counts only; never a recipient identifier',
  })
  async dispatch(
    @Param() params: AlumniEventOpsEventParamDto,
    @Body() body: AlumniEventOpsDispatchDto,
    @Query() query: AlumniEventOpsNoQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniEventOpsInvitationDispatchResponseDto> {
    rejectClientAudienceQuery(query);
    const actor = await resolveStaffActor(
      req,
      body.organization_id,
      this.grants,
    );
    return dispatchEventInvitations(
      this.deps,
      this.ports,
      actor,
      params.id,
      body,
    );
  }
}
