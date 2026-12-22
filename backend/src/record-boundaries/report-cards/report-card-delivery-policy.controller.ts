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
  DeliveryPolicyVersionDto,
  DeliveryPolicyVersionPageDto,
  PrepareDeliveryPolicyDraftDto,
  PublishDeliveryPolicyDto,
} from './dto/report-card-delivery.dto';
import {
  DELIVERY_WRITE_TIER,
  deliveryActorOf,
} from './report-card-delivery-actor.helper';
import { ReportCardDeliveryLifecycleService } from './report-card-delivery-lifecycle.service';
import { ReportCardDeliveryReadService } from './report-card-delivery-read.service';
import { draftView, versionView } from './report-card-delivery.view.helper';

/**
 * FR-045 / FR-046 delivery policy. Deny by default: no role holds these grants
 * and no operation is catalogued, so every route refuses today.
 */
@ApiTags('Report card deliveries')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'No approver named, or the caller prepared this work.',
})
@ApiNotFoundResponse({
  description: 'RELEASE.OPERATION.DISABLED, or outside the caller scope.',
})
@Controller('report-cards/deliveries')
@UseGuards(SupabaseGuard, RolesGuard)
export class ReportCardDeliveryPolicyController {
  constructor(
    private readonly lifecycle: ReportCardDeliveryLifecycleService,
    private readonly reads: ReportCardDeliveryReadService,
  ) {}

  @Post('policy-drafts')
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

  @Post('policy-versions')
  @Roles(...recordBoundaryRoles(OPS.REPORT_CARD_ISSUE))
  @Throttle(DELIVERY_WRITE_TIER)
  @ApiOperation({ summary: 'Publish a saved draft as the named approver' })
  @ProjectedResponse(DeliveryPolicyVersionDto, { created: true })
  @ApiConflictResponse({ description: 'Stale version, intent reuse or retry.' })
  @ApiUnprocessableEntityResponse({ description: 'Invalid policy window.' })
  async publish(
    @Req() req: RoleScopedRequest,
    @Body() dto: PublishDeliveryPolicyDto,
  ): Promise<DeliveryPolicyVersionDto> {
    const row = await this.lifecycle.publishDraft(
      deliveryActorOf(req, dto.school_id),
      {
        draftId: dto.draft_id,
        intentId: dto.intent_id,
        baseVersion: dto.base_version,
        reason: dto.reason,
        evidence: dto.evidence,
        provenance: dto.provenance,
      },
      new Date(),
    );
    return versionView(row);
  }

  @Get('policy-versions')
  @Roles(...recordBoundaryRoles(OPS.REPORT_CARD_ISSUE_READ))
  @ApiOperation({ summary: 'List published delivery policy versions' })
  @ProjectedResponse(DeliveryPolicyVersionPageDto)
  async versions(
    @Req() req: RoleScopedRequest,
    @Query() query: DeliveryPageQueryDto,
  ): Promise<DeliveryPolicyVersionPageDto> {
    const { rows, total } = await this.reads.policyVersions(
      deliveryActorOf(req, query.school_id),
      query.page,
      query.page_size,
    );
    return {
      items: rows.map(versionView),
      total,
      page: query.page,
      page_size: query.page_size,
    };
  }
}
