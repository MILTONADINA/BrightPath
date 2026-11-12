import { applyDecorators } from '@nestjs/common';
import {
  ApiBody,
  ApiExtraModels,
  ApiResponse,
  getSchemaPath,
} from '@nestjs/swagger';
import { SyncPushAttendanceDto } from './dto/sync-push-attendance.dto';
import { SyncPushClinicVisitDto } from './dto/sync-push-clinic.dto';
import { SyncPushGradeDto } from './dto/sync-push-grade.dto';
import {
  ApiAssessmentUnavailable,
  ASSESSMENT_MAX_CONFLICT_DESCRIPTION,
  ASSESSMENT_NOT_FOUND_DESCRIPTION,
} from '../assessments/assessment-delete-responses.decorator';
import { SyncPushRecordDto } from './dto/sync-push-record.dto';
import { SyncPushSecurityRoundDto } from './dto/sync-push-security-round.dto';
import { ApiReplaySyncIntentEnvelopeDto } from './dto/api-replay-sync-intent.dto';

/**
 * Publish the strict table-specific wire union for every dynamic sync route.
 * The grade table writes through the assessments soft-delete gate, so every
 * push route can answer 503 while that migration is pending, and a grade
 * push for a deleted or unknown assessment answers 404 or 409. Only those
 * grade-specific statuses are added: the routes own their 400/401/403, so the
 * generic guard wording never overrides the explicit sync 403.
 */
export function ApiSyncPushBody(options: { replayEnvelope?: boolean } = {}) {
  const tableUnion = {
    oneOf: [
      { $ref: getSchemaPath(SyncPushAttendanceDto) },
      { $ref: getSchemaPath(SyncPushGradeDto) },
      { $ref: getSchemaPath(SyncPushClinicVisitDto) },
      { $ref: getSchemaPath(SyncPushSecurityRoundDto) },
    ],
  };
  // BPB-API-REPLAY: a declared route also carries the replay envelope
  // (intent_id, base_versions) beside the table record.
  const schema = options.replayEnvelope
    ? {
        allOf: [
          { $ref: getSchemaPath(ApiReplaySyncIntentEnvelopeDto) },
          tableUnion,
        ],
      }
    : tableUnion;
  return applyDecorators(
    ApiResponse({
      status: 404,
      description: `Grade table only: ${ASSESSMENT_NOT_FOUND_DESCRIPTION}`,
    }),
    ApiResponse({
      status: 409,
      description: `Grade table only: ${ASSESSMENT_MAX_CONFLICT_DESCRIPTION}`,
    }),
    ApiAssessmentUnavailable(),
    ApiExtraModels(
      SyncPushRecordDto,
      SyncPushAttendanceDto,
      SyncPushGradeDto,
      SyncPushClinicVisitDto,
      SyncPushSecurityRoundDto,
      ApiReplaySyncIntentEnvelopeDto,
    ),
    ApiBody({ required: true, schema }),
  );
}
