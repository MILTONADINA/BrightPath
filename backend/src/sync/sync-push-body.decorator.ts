import { applyDecorators } from '@nestjs/common';
import {
  ApiBody,
  ApiExtraModels,
  ApiResponse,
  getSchemaPath,
} from '@nestjs/swagger';
import {
  ApiAssessmentUnavailable,
  ASSESSMENT_MAX_CONFLICT_DESCRIPTION,
  ASSESSMENT_NOT_FOUND_DESCRIPTION,
} from '../assessments/assessment-delete-responses.decorator';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import {
  SyncBatchItemView,
  SyncIntentStatusView,
  SyncOperationResultView,
} from './dto/sync-response.dto';
import { SyncPushAttendanceDto } from './dto/sync-push-attendance.dto';
import { SyncPushGradeDto } from './dto/sync-push-grade.dto';
import { SyncPushRecordDto } from './dto/sync-push-record.dto';
import { SyncPushSecurityRoundDto } from './dto/sync-push-security-round.dto';

/**
 * Publish the generated operation record as the body of every sync write
 * route (FR-008). The grade operation writes through the assessments
 * soft-delete gate, so the route can answer 503 while that migration is
 * pending, and a grade write for a deleted or unknown assessment answers 404
 * or 409. Only those grade-specific statuses are added: the route owns its
 * 400/401/403, so the generic guard wording never overrides the explicit sync
 * 403.
 */
export function ApiSyncPushBody(options: { legacyRecord?: boolean } = {}) {
  // The legacy, profile-denied /sync/record/:table routes still publish their
  // own table-record union until Flutter migrates (feature 57 migration step
  // 4). clinic_visits is not in it: clinical writes are refused (feature 07).
  const schema = options.legacyRecord
    ? {
        oneOf: [
          { $ref: getSchemaPath(SyncPushAttendanceDto) },
          { $ref: getSchemaPath(SyncPushGradeDto) },
          { $ref: getSchemaPath(SyncPushSecurityRoundDto) },
        ],
      }
    : { $ref: getSchemaPath(SyncOperationRecordDto) };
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
      SyncOperationRecordDto,
      SyncPushRecordDto,
      SyncPushAttendanceDto,
      SyncPushGradeDto,
      SyncPushSecurityRoundDto,
    ),
    ApiBody({ required: true, schema }),
  );
}

/**
 * INV-CONTRACT-023: the 201 of POST /sync/intents, the operation result
 * `SyncOperationService.submit` returns. Composed here so the controller keeps
 * its 150-line cap.
 */
export function ApiSyncCreated() {
  return ApiResponse({
    status: 201,
    type: SyncOperationResultView,
    description: 'Operation applied',
  });
}

/** POST /sync/intents/batch: a typed result per item (FR-012) and its refusals. */
export const ApiSyncBatchCreated = () =>
  applyDecorators(
    ApiResponse({
      status: 201,
      type: [SyncBatchItemView],
      description: 'Per-item SyncBatchItemResult (FR-012)',
    }),
    ApiResponse({ status: 400, description: 'Validation failed' }),
    ApiResponse({ status: 401, description: 'Unauthorized' }),
  );

/** GET /sync/intents/:intentId/status: the INDETERMINATE recovery read. */
export const ApiSyncIntentStatusOk = () =>
  applyDecorators(
    ApiResponse({
      status: 200,
      type: SyncIntentStatusView,
      description: 'COMMITTED, PENDING, CONFLICTED or CHANGED_AUTHORITY',
    }),
    ApiResponse({
      status: 404,
      description:
        'Unknown, another principal, tenant or school: always the identical 404',
    }),
  );
