import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  HOUSING_APPROVE,
  HOUSING_DRAFT,
} from '../common/capabilities/tertiary-accommodation.capabilities';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import {
  HostelChangePageDto,
  HostelChangeViewDto,
  ProposeHostelChangeDto,
  ReviewedVersionDto,
} from './dto/tertiary-hostel-change.dto';
import { AccommodationPageQueryDto } from './dto/tertiary-accommodation.dto';
import { accommodationActor } from './tertiary-accommodation.actor';
import {
  RequiresAccommodationCapability,
  TertiaryAccommodationGuard,
  type ExamRequest,
} from './tertiary-accommodation.guard';
import { TertiaryHostelChangesService } from './tertiary-hostel-changes.service';

/** Feature 06 FR-019 (J088): proposals on an approved hostel. */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('tertiary')
@UseGuards(SupabaseGuard, TertiaryAccommodationGuard)
export class TertiaryHostelChangesController {
  constructor(private readonly changes: TertiaryHostelChangesService) {}

  @Get('hostel-changes')
  @RequiresAccommodationCapability('housing-view')
  @ApiOperation({ summary: 'Changes waiting for a decision (cursor, max 100)' })
  @ProjectResponseOnto(HostelChangePageDto)
  @ApiResponse({ status: 200, type: HostelChangePageDto })
  waiting(@Req() req: ExamRequest, @Query() query: AccommodationPageQueryDto) {
    return this.changes.waiting(accommodationActor(req), query);
  }

  @Post('hostels/:hostelId/changes')
  @HttpCode(201)
  @Throttle({ medium: { ttl: 10000, limit: 30 } })
  @RequiresAccommodationCapability(HOUSING_DRAFT)
  @ApiOperation({ summary: 'Propose a change to an approved hostel' })
  @ProjectResponseOnto(HostelChangeViewDto)
  propose(
    @Param('hostelId', ParseUUIDPipe) hostelId: string,
    @Body() dto: ProposeHostelChangeDto,
    @Req() req: ExamRequest,
  ) {
    return this.changes.propose(accommodationActor(req), hostelId, dto);
  }

  @Post('hostel-changes/:changeId/approve')
  @HttpCode(200)
  @Throttle({ medium: { ttl: 10000, limit: 30 } })
  @RequiresAccommodationCapability(HOUSING_APPROVE)
  @ApiOperation({ summary: 'Approve a proposed hostel change' })
  @ProjectResponseOnto(HostelChangeViewDto)
  approve(
    @Param('changeId', ParseUUIDPipe) changeId: string,
    @Body() dto: ReviewedVersionDto,
    @Req() req: ExamRequest,
  ) {
    const actor = accommodationActor(req);
    return this.changes.decide(actor, changeId, true, dto.version);
  }

  @Post('hostel-changes/:changeId/reject')
  @HttpCode(200)
  @Throttle({ medium: { ttl: 10000, limit: 30 } })
  @RequiresAccommodationCapability(HOUSING_APPROVE)
  @ApiOperation({ summary: 'Reject a proposed hostel change' })
  @ProjectResponseOnto(HostelChangeViewDto)
  reject(
    @Param('changeId', ParseUUIDPipe) changeId: string,
    @Req() req: ExamRequest,
  ) {
    return this.changes.decide(accommodationActor(req), changeId, false);
  }
}
