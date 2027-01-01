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
import { LmsRecordChoices } from './lms-record-choices.service';
import { LmsRecordService } from './lms-record.service';
import {
  MediaDraftDto,
  PublishRecordDto,
  RecordChoicePageDto,
  RecordChoicesDto,
  RecordDraftReceiptDto,
  RecordPageDto,
  RecordWindowDto,
} from './lms-record.dto';
import { LmsEvidenceReceiptDto } from './lms-measurement.dto';

@ApiTags('LMS governed records')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({ description: 'A stored school grant is required' })
@ApiConflictResponse({ description: 'Refused, stale or superseded' })
@Controller('lms/media-representations')
@UseGuards(SupabaseGuard, LmsRecordGuard)
export class LmsMediaRecordsController {
  constructor(
    private readonly records: LmsRecordService,
    private readonly choices: LmsRecordChoices,
  ) {}

  @Get()
  @RecordAccess('media', 'read')
  @ApiOperation({ summary: 'Drafts and published history, newest first' })
  @ProjectedResponse(RecordPageDto)
  list(@Query() query: RecordWindowDto): Promise<RecordPageDto> {
    return this.records.list('media', query.after);
  }

  @Get('choices')
  @RecordAccess('media', 'draft')
  @ApiOperation({ summary: 'One page of what a draft can name' })
  @ProjectedResponse(RecordChoicePageDto)
  options(@Query() query: RecordChoicesDto): Promise<RecordChoicePageDto> {
    return this.choices.list(query);
  }

  @Post('drafts')
  @RecordAccess('media', 'draft')
  @ApiOperation({ summary: 'Draft a record or its withdrawal' })
  @ProjectedResponse(RecordDraftReceiptDto, { created: true })
  draft(@Body() body: MediaDraftDto): Promise<RecordDraftReceiptDto> {
    return this.records.draft('media', {
      intentId: body.intentId,
      action: body.action,
      reason: body.reason,
      evidenceRef: body.evidenceRef,
      targetDraftId: body.targetDraftId,
      content: {
        material_id: body.materialId,
        measurement_id: body.measurementId,
        codec: body.codec,
        container: body.container,
        alternative_material_id: body.alternativeMaterialId,
      },
    });
  }

  @Post('drafts/:draftId/publish')
  @RecordAccess('media', 'publish')
  @ApiOperation({ summary: 'Publish another person\'s newest draft' })
  @ProjectedResponse(LmsEvidenceReceiptDto, { created: true })
  publish(
    @Param('draftId', ParseUUIDPipe) draftId: string,
    @Body() body: PublishRecordDto,
  ): Promise<LmsEvidenceReceiptDto> {
    return this.records.publish(
      'media',
      draftId,
      body.intentId,
      body.baseVersion,
    );
  }
}
