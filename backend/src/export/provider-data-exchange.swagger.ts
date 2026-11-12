/** Swagger contracts for the feature 74 exchange routes (kept out of the controller). */
import { applyDecorators } from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOperation,
  ApiResponse,
} from '@nestjs/swagger';

const IDEMPOTENCY = 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST';

export const ApiRegisterRecipient = () =>
  applyDecorators(
    ApiOperation({
      summary:
        'Register an external recipient (starts unverified; idempotent by intent_id)',
    }),
    ApiResponse({
      status: 201,
      description: 'Recipient registered (or replayed)',
    }),
    ApiResponse({
      status: 409,
      description: `EXCHANGE_RECIPIENT_ALREADY_REGISTERED or ${IDEMPOTENCY}`,
    }),
    ApiResponse({
      status: 429,
      description: 'EXCHANGE_RECIPIENT_VERIFICATION_LIMIT',
    }),
  );

export const ApiSubmitExchange = () =>
  applyDecorators(
    ApiOperation({
      summary:
        'Submit a bounded dataset against a schema version (refused before transmission when expired or unmapped)',
    }),
    ApiResponse({
      status: 201,
      description:
        'Submission pending transmission (or replayed); never reported as submitted here',
    }),
    ApiResponse({
      status: 409,
      description: `INTEGRATION_CANDIDATE_NOT_ADMITTED, AMBIGUOUS_IDENTITY or ${IDEMPOTENCY}`,
    }),
    ApiResponse({
      status: 422,
      description:
        'SCHEMA_VERSION_EXPIRED or IDENTIFIER_MAPPING_NOT_EFFECTIVE with typed corrections (schema version, field, reason)',
    }),
  );

export const ApiGetSubmission = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Submission with its receipt chain and typed corrections',
    }),
    ApiResponse({
      status: 200,
      description: 'Submission and up to 100 receipts',
    }),
    ApiNotFoundResponse({
      description:
        'EXCHANGE_SUBMISSION_NOT_FOUND (also for another tenant or school)',
    }),
  );

export const ApiRecordReceipt = () =>
  applyDecorators(
    ApiOperation({
      summary:
        'Append a typed regulator receipt to a transmitted submission (append-only)',
    }),
    ApiResponse({ status: 201, description: 'Receipt appended (or replayed)' }),
    ApiResponse({
      status: 409,
      description: `EXCHANGE_SUBMISSION_NOT_SENT or ${IDEMPOTENCY}`,
    }),
    ApiNotFoundResponse({ description: 'EXCHANGE_SUBMISSION_NOT_FOUND' }),
  );

export const ApiCreateExportSnapshot = () =>
  applyDecorators(
    ApiOperation({
      summary:
        'Create a purpose-bound export snapshot for a verified recipient (BP-EXPORT-001)',
    }),
    ApiResponse({
      status: 201,
      description: 'Snapshot created (or replayed) with completeness metadata',
    }),
    ApiResponse({
      status: 403,
      description:
        'RECIPIENT_NOT_VERIFIED or EXPORT_PURPOSE_NOT_AUTHORIZED (denial audited)',
    }),
    ApiResponse({
      status: 422,
      description: 'EXPORT_IRREVERSIBILITY_NOT_ACKNOWLEDGED',
    }),
    ApiNotFoundResponse({ description: 'EXCHANGE_RECIPIENT_NOT_FOUND' }),
  );
