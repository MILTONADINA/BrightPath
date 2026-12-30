import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  PrivacyIncidentOperation,
  PrivacyIncidentProfileGuard,
  SecurityOperationsIncidentsHelper,
  requireIncidentIdempotencyKey as key,
} from './security-operations-incidents.helper';
import {
  PrivacyIncidentDecisionDto,
  PrivacyIncidentGrantDto,
  PrivacyIncidentItemDto,
  PrivacyIncidentListQueryDto,
  PrivacyIncidentReportDto,
  PrivacyIncidentTransitionDto,
} from './dto/security-operations-incidents.dto';
import {
  PrivacyIncidentPageDto,
  PrivacyIncidentReportReceiptDto as ReportReceipt,
  PrivacyIncidentViewDto as IncidentView,
} from './dto/security-operations-incidents-response.dto';
import { incidentActor as actor } from './security-operations-incidents-api.helper';
import * as docs from './security-operations-incidents.controller.docs';

/**
 * Feature 81 privacy/security incident register (US-81.5, US-81.6): a
 * control-plane family separate from the /security-ops patrol log. Compiled
 * but unadmitted in FIRST_SCHOOL_PORTAL_V1 (PrivacyIncidentProfileGuard: 404
 * RELEASE.OPERATION.DISABLED before any domain read). When admitted, a live
 * time-bounded grant per incident decides access; platform rank never does.
 */
@docs.IncidentsControllerDocs()
@Controller('platform/incidents')
@UseGuards(SupabaseGuard, PrivacyIncidentProfileGuard, RolesGuard)
@Roles(UserRole.PLATFORM_ADMIN)
export class SecurityOperationsIncidentsController {
  constructor(private readonly incidents: SecurityOperationsIncidentsHelper) {}

  @Get()
  @PrivacyIncidentOperation('privacy_incident.register.list')
  @docs.ApiListOk()
  list(
    @Query() query: PrivacyIncidentListQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<PrivacyIncidentPageDto> {
    return this.incidents.list(actor(req), query);
  }

  @Get(':id')
  @PrivacyIncidentOperation('privacy_incident.register.view')
  @docs.ApiGetOk()
  get(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ): Promise<IncidentView> {
    return this.incidents.get(actor(req), id);
  }

  @Post()
  @PrivacyIncidentOperation('privacy_incident.register.report')
  @docs.ApiReportCreated()
  report(
    @Body() dto: PrivacyIncidentReportDto,
    @Req() req: RoleScopedRequest,
    @Headers('idempotency-key') k?: string,
    @Headers('x-idempotency-key') legacy?: string,
  ): Promise<ReportReceipt> {
    return this.incidents.report(actor(req), dto, key(k, legacy));
  }

  @Post(':id/transitions')
  @PrivacyIncidentOperation('privacy_incident.register.transition')
  @docs.ApiTransitionCreated()
  transition(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PrivacyIncidentTransitionDto,
    @Req() req: RoleScopedRequest,
    @Headers('idempotency-key') k?: string,
    @Headers('x-idempotency-key') legacy?: string,
  ): Promise<IncidentView> {
    return this.incidents.transition(actor(req), id, dto, key(k, legacy));
  }

  @Post(':id/items')
  @PrivacyIncidentOperation('privacy_incident.register.item')
  @docs.ApiSetItemCreated()
  setItem(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PrivacyIncidentItemDto,
    @Req() req: RoleScopedRequest,
    @Headers('idempotency-key') k?: string,
    @Headers('x-idempotency-key') legacy?: string,
  ): Promise<IncidentView> {
    return this.incidents.setItem(actor(req), id, dto, key(k, legacy));
  }

  @Post(':id/notification-decision')
  @PrivacyIncidentOperation('privacy_incident.register.decision')
  @docs.ApiDecideCreated()
  decide(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PrivacyIncidentDecisionDto,
    @Req() req: RoleScopedRequest,
    @Headers('idempotency-key') k?: string,
    @Headers('x-idempotency-key') legacy?: string,
  ): Promise<IncidentView> {
    return this.incidents.recordDecision(actor(req), id, dto, key(k, legacy));
  }

  @Post(':id/grants')
  @PrivacyIncidentOperation('privacy_incident.register.grant')
  @docs.ApiGrantCreated()
  grant(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PrivacyIncidentGrantDto,
    @Req() req: RoleScopedRequest,
    @Headers('idempotency-key') k?: string,
    @Headers('x-idempotency-key') legacy?: string,
  ): Promise<{ grantId: string; expiresAt: Date }> {
    return this.incidents.issueGrant(actor(req), id, dto, key(k, legacy));
  }
}
