import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Optional,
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
import { SkipRoles } from '../auth/skip-roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';
import {
  AlumniOecFlagGate,
  AlumniOecReleaseGuard,
} from './alumni-oec-release.guard';
import { principalId } from './alumni-onboarding-events-contribution.helper';
import {
  AlumniEventOpsFeedbackReceiptResponseDto,
  submitEventFeedback,
} from './alumni-event-feedback.helper';
import {
  ALUMNI_POLICY_PORTS,
  type AlumniPolicyPorts,
  REFUSED_ALUMNI_POLICY_PORTS,
} from './governed-policies/governed-policy.ports';
import {
  AlumniEventOpsEventParamDto,
  AlumniEventOpsFeedbackDto,
} from './dto/alumni-event-operations.dto';

const IDEMPOTENCY_HEADER = {
  name: 'Idempotency-Key',
  required: false,
  description:
    'Transport replay key (shared IdempotencyInterceptor); intent_id is the domain key',
};

/**
 * Feature 48 FR-013 / US-48.8: a participant submits event feedback under the
 * exact `EVENT_FEEDBACK` grant. The authority is the alumnus relationship
 * (identity binding to the registration's graduate) plus the grant, never a
 * staff role label and never attendance, so roles are skipped and the helper
 * derives everything on the server. Unadmitted until `alumni.eventops.enabled`.
 */
@ApiTags('Alumni event operations')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@ApiNotFoundResponse({
  description:
    'RELEASE.OPERATION.DISABLED, not the participant, or out of scope',
})
@Controller('alumni/events')
@UseGuards(SupabaseGuard, RolesGuard, AlumniOecReleaseGuard)
@AlumniOecFlagGate('alumni.eventops.enabled')
export class AlumniEventFeedbackController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Optional()
    @Inject(ALUMNI_POLICY_PORTS)
    private readonly policyPorts: AlumniPolicyPorts = REFUSED_ALUMNI_POLICY_PORTS,
  ) {}

  @Post(':id/feedback')
  @HttpCode(HttpStatus.CREATED)
  @SkipRoles()
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiHeader(IDEMPOTENCY_HEADER)
  @ApiOperation({
    summary: 'Submit event feedback once under the exact participant grant',
  })
  @ApiResponse({
    status: 201,
    type: AlumniEventOpsFeedbackReceiptResponseDto,
    description:
      'Response retained with receipt (or the committed receipt on retry)',
  })
  @ApiConflictResponse({
    description:
      'ALUMNI.INTENT.REUSED: already responded under this grant or intent reused',
  })
  @ApiUnprocessableEntityResponse({
    description:
      'ALUMNI.CONSENT.MISSING: no current exact feedback grant (declined or withdrawn)',
  })
  submit(
    @Param() params: AlumniEventOpsEventParamDto,
    @Body() body: AlumniEventOpsFeedbackDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniEventOpsFeedbackReceiptResponseDto> {
    return submitEventFeedback(
      {
        prisma: this.prisma,
        audit: this.audit,
        policyPorts: this.policyPorts,
      },
      {
        tenantId: requireTenantId(req.user?.tenant_id),
        organizationId: body.organization_id,
        principalId: principalId(req),
        eventId: params.id,
        intentId: body.intent_id,
        participantId: body.participant_id,
        answers: body.answers,
      },
    );
  }
}
