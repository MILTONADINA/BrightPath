import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { RolesGuard, type RoleScopedRequest } from '../../auth/roles.guard';
import { Roles } from '../../auth/roles.decorator';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  RECORD_BOUNDARY_OPERATIONS as OPS,
  recordBoundaryRoles,
} from '../../common/capabilities/record-boundaries.capabilities';
import { ProjectedResponse } from '../../common/validation/response-projection';
import {
  DeliveryObservationDto,
  DeliveryObservationPageDto,
  DeliveryObservationQueryDto,
  RecordDeliveryObservationDto,
} from './dto/report-card-delivery.dto';
import {
  DELIVERY_WRITE_TIER,
  deliveryActorOf,
} from './report-card-delivery-actor.helper';
import { ReportCardDeliveryLifecycleService } from './report-card-delivery-lifecycle.service';
import { ReportCardDeliveryReadService } from './report-card-delivery-read.service';
import { observationView } from './report-card-delivery.view.helper';

/** FR-042 / FR-046 delivery observations. Deny by default, like the policy. */
@ApiTags('Report card deliveries')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'No approver named, or the caller issued or receives it.',
})
@ApiNotFoundResponse({
  description: 'RELEASE.OPERATION.DISABLED, or outside the caller scope.',
})
@Controller('report-cards/deliveries/observations')
@UseGuards(SupabaseGuard, RolesGuard)
export class ReportCardDeliveryObservationController {
  constructor(
    private readonly lifecycle: ReportCardDeliveryLifecycleService,
    private readonly reads: ReportCardDeliveryReadService,
  ) {}

  @Post()
  @Roles(...recordBoundaryRoles(OPS.REPORT_CARD_ISSUE))
  @Throttle(DELIVERY_WRITE_TIER)
  @ApiOperation({ summary: 'Record a pending or failed delivery observation' })
  @ProjectedResponse(DeliveryObservationDto, { created: true })
  @ApiConflictResponse({ description: 'No policy, superseded or retry.' })
  @ApiUnprocessableEntityResponse({ description: 'Invalid observation.' })
  async observe(
    @Req() req: RoleScopedRequest,
    @Body() dto: RecordDeliveryObservationDto,
  ): Promise<DeliveryObservationDto> {
    const row = await this.lifecycle.observe(
      deliveryActorOf(req, dto.school_id),
      {
        intentId: dto.intent_id,
        issueId: dto.issue_id,
        recipientGuardianId: dto.recipient_guardian_id,
        channel: dto.channel,
        state: dto.state,
        failureCode: dto.failure_code ?? null,
        supersedesId: dto.supersedes_id ?? null,
        reason: dto.reason,
        evidence: dto.evidence,
        provenance: dto.provenance,
      },
      new Date(),
    );
    return observationView(row);
  }

  @Get()
  @Roles(...recordBoundaryRoles(OPS.REPORT_CARD_ISSUE_READ))
  @ApiOperation({ summary: 'List the delivery observations of one issue' })
  @ProjectedResponse(DeliveryObservationPageDto)
  async observations(
    @Req() req: RoleScopedRequest,
    @Query() query: DeliveryObservationQueryDto,
  ): Promise<DeliveryObservationPageDto> {
    const { rows, total } = await this.reads.observations(
      deliveryActorOf(req, query.school_id),
      query.issue_id,
      query.page,
      query.page_size,
    );
    return {
      items: rows.map(observationView),
      total,
      page: query.page,
      page_size: query.page_size,
    };
  }
}
