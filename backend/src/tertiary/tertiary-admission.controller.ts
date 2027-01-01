import { replayDuty } from './tertiary-replay.helper';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  StoredSchoolCapability,
  StoredSchoolCapabilityGuard,
} from '../auth/role-grants/stored-school-capability.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { tertiaryActor } from './tertiary-scope.helper';
import {
  TERTIARY_RESPONDER_THROTTLE,
  TERTIARY_STAFF_THROTTLE,
} from './tertiary-throttle';
import {
  TertiaryOfferResponseDto,
  TertiaryPacketQueryDto,
  TertiaryRecordDecisionDto,
  TertiarySubmitApplicationDto,
} from './dto/tertiary-admission.dto';
import { ApiAdmissionDecisionCreated } from './tertiary-admission-docs.helper';
import { TertiaryAdmissionDecisionService } from './tertiary-admission-decision.service';
import { TertiaryAdmissionService } from './tertiary-admission.service';
import { TertiaryOfferResponseService } from './tertiary-offer-response.service';
import {
  TertiaryAdmissionCaseCommandView,
  TertiaryOfferResponseRecordView,
  TertiaryReviewerPacketView,
} from './dto/tertiary-admission-response.dto';

/** Tertiary admission: cases, reviewer packet, decisions, offer responses, equivalency. */
@ApiTags('Tertiary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('tertiary')
@UseGuards(SupabaseGuard, StoredSchoolCapabilityGuard)
export class TertiaryAdmissionController {
  constructor(
    private readonly cases: TertiaryAdmissionService,
    private readonly decisions: TertiaryAdmissionDecisionService,
    private readonly offers: TertiaryOfferResponseService,
  ) {}

  @Post('applications')
  @HttpCode(HttpStatus.CREATED)
  @StoredSchoolCapability('tertiary.application.submit')
  @replayDuty('tertiary.application.submit')
  @Throttle(TERTIARY_RESPONDER_THROTTLE)
  @ApiOperation({
    summary: 'Record a tertiary application (idempotent by intent_id)',
  })
  @ApiCreatedResponse({
    type: TertiaryAdmissionCaseCommandView,
    description: 'Application case recorded (or replayed)',
  })
  submit(
    @Req() req: RoleScopedRequest,
    @Body() dto: TertiarySubmitApplicationDto,
  ) {
    return this.cases.submit(tertiaryActor(req), dto);
  }

  @Get('applications/:id/packet')
  @StoredSchoolCapability('tertiary.application.review')
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({
    summary: 'Reviewer packet: allowlisted evidence fields only',
  })
  @ApiOkResponse({
    type: TertiaryReviewerPacketView,
    description: 'Reviewer packet',
  })
  packet(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: TertiaryPacketQueryDto,
  ) {
    return this.cases.packet(tertiaryActor(req), id, query);
  }

  @Post('applications/:id/decisions')
  @HttpCode(HttpStatus.CREATED)
  @StoredSchoolCapability('tertiary.application.review')
  @replayDuty('tertiary.application.review')
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({
    summary: 'Record a conflict-checked, reasoned admission decision',
  })
  @ApiAdmissionDecisionCreated()
  decide(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TertiaryRecordDecisionDto,
  ) {
    return this.decisions.record(tertiaryActor(req), id, dto);
  }

  @Post('offers/:id/responses')
  @HttpCode(HttpStatus.CREATED)
  @StoredSchoolCapability('tertiary.offer.respond')
  @replayDuty('tertiary.offer.respond')
  @Throttle(TERTIARY_RESPONDER_THROTTLE)
  @ApiOperation({
    summary: 'Respond to an exact offer version (idempotent; 409 when expired)',
  })
  @ApiCreatedResponse({
    type: TertiaryOfferResponseRecordView,
    description: 'Response recorded (or replayed)',
  })
  @ApiResponse({
    status: 409,
    description: 'TERTIARY.OFFER.EXPIRED or TERTIARY.STATE.CONFLICT',
  })
  respond(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TertiaryOfferResponseDto,
  ) {
    return this.offers.respond(tertiaryActor(req), id, dto);
  }
}
