/**
 * J150, J151, J155, J156. Every route asks the person the school named for the
 * family; a write also asks this session's second factor.
 */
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
  UniversityRecordChoicePageDto,
  UniversityRecordChoiceQueryDto,
  UniversityRecordDraftDto,
  UniversityRecordEndingDto,
  UniversityRecordListQueryDto,
  UniversityRecordPageDto,
  UniversityRecordPublicationDto,
  UniversityRecordSchoolListDto,
  UniversityRecordWithdrawalDto,
  UniversityRecordWithdrawnDto,
} from './dto/university-records.dto';
import { replayedWhileNamed, type RecordRequest } from './records.authority';
import { UniversityRecordChoicesService } from './records.choices.service';
import { actingRecordContext, recordContext } from './records.context';
import { UniversityRecordDraftsService } from './records.drafts.service';
import { RECORD_FAMILIES } from './records.families';
import { AnyRecordFamily, UniversityRecordsGuard } from './records.guard';
import { UniversityRecordsPublishedService } from './records.published.service';
import { namedSchools } from './records.schools.helper';
import { PrismaService } from '../../prisma/prisma.service';

const KEY = { name: 'Idempotency-Key', required: true };

@ApiTags('University records')
@ApiBearerAuth('supabase-jwt')
@Controller('university/records')
@UseGuards(SupabaseGuard, UniversityRecordsGuard)
export class UniversityRecordsController {
  constructor(
    private readonly drafts: UniversityRecordDraftsService,
    private readonly published: UniversityRecordsPublishedService,
    private readonly choices: UniversityRecordChoicesService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('schools')
  @AnyRecordFamily()
  @ApiOperation({ summary: 'Schools where the caller is a named person' })
  @ProjectedResponse(UniversityRecordSchoolListDto)
  async schools(@Req() req: RecordRequest) {
    return {
      items: await namedSchools(this.prisma, req.user, RECORD_FAMILIES),
    };
  }

  @Get('choices')
  @ApiOperation({ summary: 'A paged list a record reference is picked from' })
  @ProjectedResponse(UniversityRecordChoicePageDto)
  pickList(
    @Req() req: RecordRequest,
    @Query() query: UniversityRecordChoiceQueryDto,
  ) {
    return this.choices.page(recordContext(req, query.organization_id), query);
  }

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

  @Get()
  @ApiOperation({ summary: 'Published records of one family' })
  @ProjectedResponse(UniversityRecordPageDto)
  list(
    @Req() req: RecordRequest,
    @Query() query: UniversityRecordListQueryDto,
  ) {
    return this.published.list(
      recordContext(req, query.organization_id),
      query.family,
      query,
    );
  }

  @Post(':recordId/withdrawals')
  @ReplayedThrough(replayedWhileNamed)
  @ApiOperation({ summary: 'Withdraw a published record with a reason' })
  @ApiHeader(KEY)
  @ProjectedResponse(UniversityRecordWithdrawnDto, { created: true })
  withdraw(
    @Req() req: RecordRequest,
    @Param('recordId', new ParseUUIDPipe()) recordId: string,
    @Body() dto: UniversityRecordWithdrawalDto,
  ) {
    requireIdempotencyKey(req);
    return this.published.withdraw(
      actingRecordContext(req, dto.organization_id),
      req,
      recordId,
      dto,
    );
  }
}
