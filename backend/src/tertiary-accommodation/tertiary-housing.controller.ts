import {
  Body,
  Controller,
  Get,
  Header,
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
import { HOUSING_APPROVE } from '../common/capabilities/tertiary-accommodation.capabilities';
import {
  ProjectedResponse,
  ProjectResponseOnto,
} from '../common/validation/response-projection';
import {
  HostelAllocationViewDto,
  HostelViewDto,
  HousingOptionsDto,
  HostelPageDto,
} from './dto/tertiary-accommodation-response.dto';
import {
  AccommodationPageQueryDto,
  HousingOptionsQueryDto,
} from './dto/tertiary-accommodation.dto';
import { ReviewedVersionDto } from './dto/tertiary-hostel-change.dto';
import { accommodationActor } from './tertiary-accommodation.actor';
import {
  RequiresAccommodationCapability,
  TertiaryAccommodationGuard,
  type ExamRequest,
} from './tertiary-accommodation.guard';
import { TertiaryApprovalsService } from './tertiary-approvals.service';
import { TertiaryHousingReadsService } from './tertiary-housing-reads.service';

/** Feature 06 FR-019 (J088, J104): the lists the screens read, and approvals. */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('tertiary')
@UseGuards(SupabaseGuard, TertiaryAccommodationGuard)
export class TertiaryHousingController {
  constructor(
    private readonly reads: TertiaryHousingReadsService,
    private readonly approvals: TertiaryApprovalsService,
  ) {}

  @Get('hostels')
  @RequiresAccommodationCapability('housing-view')
  @ApiOperation({ summary: 'List the hostels of the granted schools' })
  @ProjectResponseOnto(HostelPageDto)
  @ApiResponse({ status: 200, type: HostelPageDto })
  hostels(@Req() req: ExamRequest, @Query() query: AccommodationPageQueryDto) {
    return this.reads.hostels(accommodationActor(req), query);
  }

  @Get('accommodation-options')
  @RequiresAccommodationCapability('housing-view')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Schools and enrolled learners to choose by name' })
  @ProjectedResponse(HousingOptionsDto)
  options(@Req() req: ExamRequest, @Query() query: HousingOptionsQueryDto) {
    return this.reads.options(
      accommodationActor(req),
      {
        drafts: req.draftSchools ?? [],
        approves: req.approvalSchools ?? [],
      },
      query.search,
    );
  }

  @Post('hostels/:hostelId/approve')
  @HttpCode(200)
  @Throttle({ medium: { ttl: 10000, limit: 30 } })
  @RequiresAccommodationCapability(HOUSING_APPROVE)
  @ApiOperation({ summary: 'Approve a draft hostel' })
  @ProjectResponseOnto(HostelViewDto)
  approveHostel(
    @Param('hostelId', ParseUUIDPipe) hostelId: string,
    @Body() dto: ReviewedVersionDto,
    @Req() req: ExamRequest,
  ) {
    return this.approvals.hostel(
      accommodationActor(req),
      hostelId,
      dto.version,
    );
  }

  @Post('hostel-allocations/:id/approve')
  @HttpCode(200)
  @Throttle({ medium: { ttl: 10000, limit: 30 } })
  @RequiresAccommodationCapability(HOUSING_APPROVE)
  @ApiOperation({ summary: 'Approve a draft stay' })
  @ProjectResponseOnto(HostelAllocationViewDto)
  approveAllocation(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReviewedVersionDto,
    @Req() req: ExamRequest,
  ) {
    return this.approvals.allocation(accommodationActor(req), id, dto.version);
  }
}
