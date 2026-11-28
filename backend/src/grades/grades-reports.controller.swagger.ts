import type { ApiOperationOptions, ApiResponseOptions } from '@nestjs/swagger';
import { Feature90UnofficialTranscriptResponseDto } from './dto/feature90-unofficial-transcript.dto';

/** Swagger decorator arguments of GradesReportsController. */
export const TRANSCRIPT_OPERATION: ApiOperationOptions = {
  summary:
    'Unofficial interim transcript projection (not an official artifact)',
  description:
    'Labelled authenticity=unofficial, scope=interim with labels.as_of; carries no seal or issuance reference. Official transcripts come only from signed issuance.',
};
export const TRANSCRIPT_OK: ApiResponseOptions = {
  type: Feature90UnofficialTranscriptResponseDto,
  description: 'Unofficial interim projection with labels',
};
export const STATISTICS_OPERATION: ApiOperationOptions = {
  summary:
    'Get grade statistics (distribution, averages) for a class/subject/assessment',
};
