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
  DeliveryPageQueryDto,
  DeliveryPolicyDraftDto,
  DeliveryPolicyDraftPageDto,
  PrepareDeliveryPolicyDraftDto,
} from './dto/report-card-delivery.dto';
import {
  DELIVERY_WRITE_TIER,
  deliveryActorOf,
} from './report-card-delivery-actor.helper';
import { ReportCardDeliveryLifecycleService } from './report-card-delivery-lifecycle.service';
import { ReportCardDeliveryReadService } from './report-card-delivery-read.service';
import { draftView } from './report-card-delivery.view.helper';

/** FR-045 / FR-046 delivery policy drafts. Deny by default, like publication. */
@ApiTags('Report card deliveries')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'The role is not granted.' })
@ApiNotFoundResponse({
  description: 'RELEASE.OPERATION.DISABLED, or outside the caller scope.',
})
@Controller('report-cards/deliveries/policy-drafts')
@UseGuards(SupabaseGuard, RolesGuard)
export class ReportCardDeliveryDraftController {
  constructor(
    private readonly lifecycle: ReportCardDeliveryLifecycleService,
    private readonly reads: ReportCardDeliveryReadService,
  ) {}

  @Post()
  @Roles(...recordBoundaryRoles(OPS.REPORT_CARD_ISSUE))
  @Throttle(DELIVERY_WRITE_TIER)
  @ApiOperation({ summary: 'Save a delivery policy draft for approval' })
  @ProjectedResponse(DeliveryPolicyDraftDto, { created: true })
  @ApiConflictResponse({ description: 'Intent reused or retry.' })
  @ApiUnprocessableEntityResponse({ description: 'Invalid policy.' })
  async prepare(
    @Req() req: RoleScopedRequest,
    @Body() dto: PrepareDeliveryPolicyDraftDto,
  ): Promise<DeliveryPolicyDraftDto> {
    const row = await this.lifecycle.prepare(
      deliveryActorOf(req, dto.school_id),
      {
        intentId: dto.intent_id,
        channels: dto.channels,
        recipientRelationships: dto.recipient_relationships,
        effectiveFrom: new Date(dto.effective_from),
        effectiveTo: dto.effective_to ? new Date(dto.effective_to) : null,
        reason: dto.reason,
        evidence: dto.evidence,
        provenance: dto.provenance,
      },
      new Date(),
    );
    return draftView(row);
  }

  @Get()
  @Roles(...recordBoundaryRoles(OPS.REPORT_CARD_ISSUE_READ))
  @ApiOperation({ summary: 'List saved delivery policy drafts for approval' })
  @ProjectedResponse(DeliveryPolicyDraftPageDto)
  async drafts(
    @Req() req: RoleScopedRequest,
    @Query() query: DeliveryPageQueryDto,
  ): Promise<DeliveryPolicyDraftPageDto> {
    const { rows, total } = await this.reads.policyDrafts(
      deliveryActorOf(req, query.school_id),
      query.page,
      query.page_size,
    );
    return {
      items: rows.map(draftView),
      total,
      page: query.page,
      page_size: query.page_size,
    };
  }
}
