import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ProjectedResponse } from '../../common/validation/response-projection';
import { LmsRecordGuard, RecordAccess } from './lms-record-authority.service';
import { LmsRecordService } from './lms-record.service';
import {
  LmsDiscussionPolicyDraftDto,
  LmsPublishRecordDto,
  LmsRecordDraftReceiptDto,
  LmsRecordPageDto,
  LmsRecordWindowDto,
} from './lms-record.dto';
import { LmsEvidenceReceiptDto } from './lms-measurement.dto';

@ApiTags('LMS governed records')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({ description: 'A stored school grant is required' })
@ApiConflictResponse({ description: 'Refused, stale or superseded' })
@Controller('lms/discussion-policies')
@UseGuards(SupabaseGuard, LmsRecordGuard)
export class LmsDiscussionRecordsController {
  constructor(private readonly records: LmsRecordService) {}

  @Get()
  @RecordAccess('discussion', 'read')
  @ApiOperation({ summary: 'Drafts and published history, newest first' })
  @ProjectedResponse(LmsRecordPageDto)
  list(@Query() query: LmsRecordWindowDto): Promise<LmsRecordPageDto> {
    return this.records.list('discussion', query.after);
  }

  @Post('drafts')
  @RecordAccess('discussion', 'draft')
  @ApiOperation({ summary: 'Draft a record or its withdrawal' })
  @ProjectedResponse(LmsRecordDraftReceiptDto, { created: true })
  draft(
    @Body() body: LmsDiscussionPolicyDraftDto,
  ): Promise<LmsRecordDraftReceiptDto> {
    return this.records.draft('discussion', {
      intentId: body.intentId,
      action: body.action,
      reason: body.reason,
      evidenceRef: body.evidenceRef,
      targetDraftId: body.targetDraftId,
      content: {
        appeal_window_days: body.appealWindowDays,
        quarantine_hides_descendants: body.quarantineHidesDescendants,
      },
    });
  }

  @Post('drafts/:draftId/publish')
  @RecordAccess('discussion', 'publish')
  @ApiOperation({ summary: "Publish another person's newest draft" })
  @ProjectedResponse(LmsEvidenceReceiptDto, { created: true })
  publish(
    @Param('draftId', ParseUUIDPipe) draftId: string,
    @Body() body: LmsPublishRecordDto,
  ): Promise<LmsEvidenceReceiptDto> {
    return this.records.publish(
      'discussion',
      draftId,
      body.intentId,
      body.baseVersion,
    );
  }
}
