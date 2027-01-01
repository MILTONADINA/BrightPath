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
  LmsMediaDraftDto,
  LmsPublishRecordDto,
  LmsRecordChoicePageDto,
  LmsRecordChoicesDto,
  LmsRecordDraftReceiptDto,
  LmsRecordPageDto,
  LmsRecordWindowDto,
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
  @ProjectedResponse(LmsRecordPageDto)
  list(@Query() query: LmsRecordWindowDto): Promise<LmsRecordPageDto> {
    return this.records.list('media', query.after);
  }

  @Get('choices')
  @RecordAccess('media', 'draft')
  @ApiOperation({ summary: 'One page of what a draft can name' })
  @ProjectedResponse(LmsRecordChoicePageDto)
  options(
    @Query() query: LmsRecordChoicesDto,
  ): Promise<LmsRecordChoicePageDto> {
    return this.choices.list(query);
  }

  @Post('drafts')
  @RecordAccess('media', 'draft')
  @ApiOperation({ summary: 'Draft a record or its withdrawal' })
  @ProjectedResponse(LmsRecordDraftReceiptDto, { created: true })
  draft(@Body() body: LmsMediaDraftDto): Promise<LmsRecordDraftReceiptDto> {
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
  @ApiOperation({ summary: "Publish another person's newest draft" })
  @ProjectedResponse(LmsEvidenceReceiptDto, { created: true })
  publish(
    @Param('draftId', ParseUUIDPipe) draftId: string,
    @Body() body: LmsPublishRecordDto,
  ): Promise<LmsEvidenceReceiptDto> {
    return this.records.publish(
      'media',
      draftId,
      body.intentId,
      body.baseVersion,
    );
  }
}
