/** J150, J151, J155, J156: one named person drafts, another publishes. */
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ReplayedThrough } from '../../common/interceptors/idempotency.interceptor';
import { ProjectedResponse } from '../../common/validation/response-projection';
import {
  InstitutionRulesDraftOutcomeDto,
  InstitutionRulesDraftPageDto,
  InstitutionRulesDraftResponseDto,
} from '../../institution-rules/dto/institution-rules-drafts.dto';
import { requireIdempotencyKey } from '../../institution-rules/institution-rules-scope.helper';
import {
  UniversityRecordDraftDto,
  UniversityRecordEndingDto,
  UniversityRecordListQueryDto,
  UniversityRecordPublicationDto,
} from './dto/university-records.dto';
import { replayedWhileNamed, type RecordRequest } from './records.authority';
import { actingRecordContext, recordContext } from './records.context';
import { UniversityRecordDraftsService } from './records.drafts.service';
import { UniversityRecordsGuard } from './records.guard';

const KEY = { name: 'Idempotency-Key', required: true };

@ApiTags('University records')
@ApiBearerAuth('supabase-jwt')
@Controller('university/records')
@UseGuards(SupabaseGuard, UniversityRecordsGuard)
export class UniversityRecordDraftsController {
  constructor(private readonly drafts: UniversityRecordDraftsService) {}

  @Get('drafts')
  @ApiOperation({ summary: 'Drafts awaiting a second person' })
  @ProjectedResponse(InstitutionRulesDraftPageDto)
  pending(
    @Req() req: RecordRequest,
    @Query() query: UniversityRecordListQueryDto,
  ) {
    return this.drafts.pending(
      recordContext(req, query.organization_id),
      query.family,
      query,
    );
  }

  @Post('drafts')
  @ReplayedThrough(replayedWhileNamed)
  @ApiOperation({ summary: 'Draft a record for a second person to publish' })
  @ApiHeader(KEY)
  @ProjectedResponse(InstitutionRulesDraftResponseDto, { created: true })
  draft(@Req() req: RecordRequest, @Body() dto: UniversityRecordDraftDto) {
    requireIdempotencyKey(req);
    return this.drafts.draft(
      actingRecordContext(req, dto.organization_id),
      req,
      dto,
    );
  }

  @Post('drafts/:draftId/publications')
  @ReplayedThrough(replayedWhileNamed)
  @ApiOperation({ summary: 'Publish another person’s record draft' })
  @ApiHeader(KEY)
  @ProjectedResponse(InstitutionRulesDraftOutcomeDto, { created: true })
  publish(
    @Req() req: RecordRequest,
    @Param('draftId', new ParseUUIDPipe()) draftId: string,
    @Body() dto: UniversityRecordPublicationDto,
  ) {
    requireIdempotencyKey(req);
    return this.drafts.publish(
      actingRecordContext(req, dto.organization_id),
      req,
      draftId,
      dto,
    );
  }

  @Post('drafts/:draftId/endings')
  @ReplayedThrough(replayedWhileNamed)
  @ApiOperation({ summary: 'Reject or withdraw a record draft' })
  @ApiHeader(KEY)
  @ProjectedResponse(InstitutionRulesDraftOutcomeDto, { created: true })
  end(
    @Req() req: RecordRequest,
    @Param('draftId', new ParseUUIDPipe()) draftId: string,
    @Body() dto: UniversityRecordEndingDto,
  ) {
    requireIdempotencyKey(req);
    return this.drafts.end(
      actingRecordContext(req, dto.organization_id),
      req,
      draftId,
      dto,
    );
  }
}
