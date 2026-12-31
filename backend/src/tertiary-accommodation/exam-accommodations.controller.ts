import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiTags,
  ApiOperation,
  ApiOkResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  EXAM_READ,
  EXAM_APPROVE,
} from '../common/capabilities/tertiary-accommodation.capabilities';
import {
  ProjectedResponse,
  ProjectResponseOnto,
} from '../common/validation/response-projection';
import {
  ExamArrangementChoicePage,
  ExamArrangementDetail,
  ExamArrangementDraft,
  ExamArrangementApproval,
  ExamArrangementReceipt,
  ExamPickerQuery,
} from './dto/exam-accommodations.dto';
import { ExamAccommodationsService } from './exam-accommodations.service';
import {
  TertiaryAccommodationGuard,
  RequiresAccommodationCapability,
  type ExamRequest,
} from './tertiary-accommodation.guard';
import { accommodationActor } from './tertiary-accommodation.actor';

@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('tertiary/exam-accommodations')
@UseGuards(SupabaseGuard, TertiaryAccommodationGuard)
export class ExamAccommodationsController {
  constructor(private readonly service: ExamAccommodationsService) {}

  @Get()
  @RequiresAccommodationCapability('exam-detail')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Pick registrations without private reasons' })
  @ProjectResponseOnto(ExamArrangementChoicePage)
  @ApiOkResponse({ type: ExamArrangementChoicePage })
  list(@Req() req: ExamRequest, @Query() query: ExamPickerQuery) {
    return this.service.list(
      accommodationActor(req),
      req.draftSchools ?? [],
      req.approvalSchools ?? [],
      query.after,
    );
  }

  @Get(':id')
  @RequiresAccommodationCapability('exam-detail')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Review the current private arrangement request' })
  @ProjectedResponse(ExamArrangementDetail)
  detail(@Req() req: ExamRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.detail(accommodationActor(req), id);
  }

  @Post(':id/draft')
  @RequiresAccommodationCapability(EXAM_READ)
  @ApiOperation({ summary: 'Submit a private request for separate approval' })
  @ProjectedResponse(ExamArrangementReceipt, { created: true })
  draft(
    @Req() req: ExamRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: ExamArrangementDraft,
  ) {
    return this.service.draft(accommodationActor(req), id, body);
  }

  @Post(':id/approve')
  @RequiresAccommodationCapability(EXAM_APPROVE)
  @ApiOperation({
    summary: 'Approve operational adjustments for one current request',
  })
  @ProjectedResponse(ExamArrangementReceipt, { created: true })
  approve(
    @Req() req: ExamRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: ExamArrangementApproval,
  ) {
    return this.service.approve(accommodationActor(req), id, body);
  }
}
