import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectedResponse } from '../common/validation/response-projection';
import { PrismaService } from '../prisma/prisma.service';
import {
  TVET_PRODUCER_APPROVERS,
  TvetGovernedProducersService,
} from './competency/tvet-governed-producers.service';
import type { NamedProducerApprovers } from './competency/tvet-producer-governance.helper';
import {
  TvetGovernedQueryDto,
  TvetGovernedReviewView,
  TvetPlacementChoicePageView,
  TvetPlacementChoiceQueryDto,
  TvetPlacementRecordPageView,
  TvetPlacementRecordRequestDto,
  TvetPlacementRecordRequestView,
  TvetPlacementRecordReviewDto,
} from './dto/tvet-governed-records.dto';
import {
  PLACEMENT_DRAFT_CAPABILITY,
  placementActor,
  type PlacementRecordRequest,
} from './tvet-placement-record-authority.helper';
import { listPlacementChoices } from './tvet-placement-record-choices.helper';
import {
  DecisionReplay,
  DraftReplay,
} from './tvet-placement-record-gate.helper';
import { TvetPlacementRecordGuard } from './tvet-placement-record.guard';
import {
  draftPlacementRecord,
  listPlacementRecords,
  reviewPlacementRecord,
} from './tvet-placement-record-route.helper';

/** Feature 92 FR-018: publish a placement record through request and review. */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Refused with a stable code' })
@ApiNotFoundResponse({ description: 'Not found in this tenant and school' })
@Controller('tvet/placement-record-requests')
@UseGuards(SupabaseGuard, RolesGuard)
export class TvetPlacementRecordController {
  constructor(
    private readonly service: TvetGovernedProducersService,
    private readonly prisma: PrismaService,
    @Inject(TVET_PRODUCER_APPROVERS)
    private readonly approvers: NamedProducerApprovers,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @AdmitsSchoolGrant(PLACEMENT_DRAFT_CAPABILITY)
  @DraftReplay()
  @Throttle({ short: { limit: 30, ttl: 60000 } })
  @ApiOperation({ summary: 'Draft a placement record version' })
  @ApiConflictResponse({ description: 'Intent or version conflict' })
  @ProjectedResponse(TvetPlacementRecordRequestView, { created: true })
  submit(
    @Body() dto: TvetPlacementRecordRequestDto,
    @Req() req: PlacementRecordRequest,
  ) {
    return draftPlacementRecord(this.service, this.prisma, req, dto);
  }

  @Get()
  @SkipRoles()
  @UseGuards(TvetPlacementRecordGuard)
  @ApiOperation({ summary: 'List placement record requests' })
  @ProjectedResponse(TvetPlacementRecordPageView)
  list(
    @Query() query: TvetGovernedQueryDto,
    @Req() req: PlacementRecordRequest,
  ) {
    return listPlacementRecords(this.service, this.prisma, req, query);
  }

  @Get('choices')
  @SkipRoles()
  @UseGuards(TvetPlacementRecordGuard)
  @ApiOperation({ summary: 'Attachments, partners and evidence to pick from' })
  @ProjectedResponse(TvetPlacementChoicePageView)
  async choices(
    @Query() query: TvetPlacementChoiceQueryDto,
    @Req() req: PlacementRecordRequest,
  ) {
    const actor = await placementActor(this.prisma, req, query.organization_id);
    return listPlacementChoices(this.prisma, actor, query);
  }

  @Post(':requestId/review')
  @HttpCode(HttpStatus.OK)
  @SkipRoles()
  @UseGuards(TvetPlacementRecordGuard)
  @DecisionReplay()
  @Throttle({ short: { limit: 30, ttl: 60000 } })
  @ApiOperation({ summary: 'Publish or reject a placement record request' })
  @ApiParam({ name: 'requestId', format: 'uuid' })
  @ApiConflictResponse({ description: 'Intent or version conflict' })
  @ProjectedResponse(TvetGovernedReviewView)
  review(
    @Param('requestId', ParseUUIDPipe) requestId: string,
    @Body() dto: TvetPlacementRecordReviewDto,
    @Req() req: PlacementRecordRequest,
  ) {
    return reviewPlacementRecord(
      this.service,
      this.prisma,
      this.approvers,
      req,
      requestId,
      dto,
    );
  }
}
