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
  AlumniOecFlagGate,
  AlumniOecReleaseGuard,
} from './alumni-oec-release.guard';
import {
  ALUMNI_EVENT_OPS_PORTS,
  type AlumniEventOpsPorts,
} from './alumni-event-ops.ports';
import {
  AlumniEventThanksComposeResponseDto,
  AlumniEventThanksDispatchResponseDto,
} from './alumni-event-thanks.helper';
import * as routes from './alumni-event-thanks-routes.helper';
import {
  AlumniEventOpsChildParamDto,
  AlumniEventOpsEventParamDto,
  AlumniEventOpsIntentDto,
  AlumniEventOpsThanksDto,
} from './dto/alumni-event-operations.dto';
import * as docs from './alumni-event-thanks.swagger';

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
@ApiForbiddenResponse(docs.FORBIDDEN)
@ApiNotFoundResponse(docs.NOT_FOUND)
@ApiConflictResponse(docs.CONFLICT)
@ApiUnprocessableEntityResponse(docs.UNPROCESSABLE)
@ApiTooManyRequestsResponse({ description: 'Rate limited (Retry-After)' })
@Controller('alumni/events')
@UseGuards(SupabaseGuard, RolesGuard, AlumniOecReleaseGuard)
@AlumniOecFlagGate('alumni.eventops.enabled')
export class AlumniEventThanksController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(ALUMNI_OEC_GRANT_RESOLVER)
    private readonly grants: AlumniOecGrantResolver,
    @Inject(ALUMNI_EVENT_OPS_PORTS)
    private readonly events: AlumniEventOpsPorts,
  ) {}

  @Post(':id/thanks')
  @AdmitsSchoolGrant('alumni.event.thanks.author')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation(docs.COMPOSE_OPERATION)
  @ApiResponse(docs.COMPOSE_RESPONSE)
  async compose(
    @Param() params: AlumniEventOpsEventParamDto,
    @Body() body: AlumniEventOpsThanksDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniEventThanksComposeResponseDto> {
    return routes.composeThanksRoute(
      this.prisma,
      this.audit,
      this.grants,
      this.events,
      params,
      body,
      req,
    );
  }

  @Post(':id/thanks/:childId/dispatch')
  @AdmitsSchoolGrant('alumni.event.thanks.dispatch')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation(docs.DISPATCH_OPERATION)
  @ApiResponse(docs.DISPATCH_RESPONSE)
  async dispatch(
    @Param() params: AlumniEventOpsChildParamDto,
    @Body() body: AlumniEventOpsIntentDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniEventThanksDispatchResponseDto> {
    return routes.dispatchThanksRoute(
      this.prisma,
      this.audit,
      this.grants,
      this.events,
      params,
      body,
      req,
    );
  }
}
