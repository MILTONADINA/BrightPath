import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
  applyDecorators,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { requireActorId } from '../../common/require-actor-id';
import { requireTenantId } from '../../common/require-tenant-id';
import {
  CommEmergencyAcknowledgeDto,
  CommEmergencyCancelDto,
  CommEmergencyCloseDto,
  CommEmergencyConfirmDto,
  CommEmergencyEscalateDto,
  CommEmergencyExceptionDto,
  CommEmergencyIncidentResponseDto,
  CommEmergencyInitiateDto,
  CommEmergencyStepResponseDto,
} from '../dto/comm-emergency.dto';
import { CommEmergencyService } from './comm-emergency.service';

/** One step route: 200 with the step projection. */
function EmergencyStep(path: string, summary: string) {
  return applyDecorators(
    Post(path),
    HttpCode(HttpStatus.OK),
    ApiOperation({ summary }),
    ApiOkResponse({ type: CommEmergencyStepResponseDto }),
    ApiConflictResponse({ description: 'Step not allowed in this state' }),
  );
}

/**
 * features/feature-09 FR-003 / US-09.3 (BP-COMMS-EMERGENCY-001). The separately
 * activated emergency workflow. It stays disabled: every route answers
 * 404 RELEASE.OPERATION.DISABLED until a profile admits it, then refuses with
 * COMM_CAPABILITY_NOT_GRANTED until a grant source names the authority (LB-07 open).
 * Rate limit 5/min per the feature's emergency limit.
 */
@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability not granted, or actor not allowed' })
@ApiNotFoundResponse({ description: 'RELEASE.OPERATION.DISABLED, or incident unavailable' })
@ApiUnprocessableEntityResponse({ description: 'Template claim or required reference refused' })
@Controller('emergency/incidents')
@UseGuards(SupabaseGuard)
@Throttle({ long: { ttl: 60000, limit: 5 } })
export class CommEmergencyController {
  constructor(private readonly emergency: CommEmergencyService) {}

  @Post()
  @ApiOperation({ summary: 'Initiate an emergency incident (named authority)' })
  @ApiCreatedResponse({ type: CommEmergencyIncidentResponseDto })
  initiate(@Body() dto: CommEmergencyInitiateDto, @Req() req: AuthenticatedRequest) {
    const c = ctx(req);
    return this.emergency.initiate(c.tenantId, c.actorId, dto);
  }

  @EmergencyStep(':id/confirm', 'Confirm an incident as a second, distinct person')
  confirm(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CommEmergencyConfirmDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const c = ctx(req);
    return this.emergency.confirm(c.tenantId, c.actorId, id, dto);
  }

  @EmergencyStep(':id/exception', 'Record a justified confirmation exception')
  exception(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CommEmergencyExceptionDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const c = ctx(req);
    return this.emergency.recordException(c.tenantId, c.actorId, id, dto);
  }

  @EmergencyStep(':id/escalate', 'Escalate to named recipients with a manual fallback')
  escalate(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CommEmergencyEscalateDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const c = ctx(req);
    return this.emergency.escalate(c.tenantId, c.actorId, id, dto);
  }

  @EmergencyStep(':id/acknowledge', 'Acknowledge as the authenticated recipient')
  acknowledge(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CommEmergencyAcknowledgeDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const c = ctx(req);
    return this.emergency.acknowledge(c.tenantId, c.actorId, id, dto);
  }

  @EmergencyStep(':id/cancel', 'Cancel a false alert and stop further escalation')
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CommEmergencyCancelDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const c = ctx(req);
    return this.emergency.cancel(c.tenantId, c.actorId, id, dto);
  }

  @EmergencyStep(':id/close', 'Close with an after-action review reference')
  close(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CommEmergencyCloseDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const c = ctx(req);
    return this.emergency.close(c.tenantId, c.actorId, id, dto);
  }
}

function ctx(req: AuthenticatedRequest) {
  return {
    tenantId: requireTenantId(req.user?.tenant_id),
    actorId: requireActorId(req.user?.sub),
  };
}
