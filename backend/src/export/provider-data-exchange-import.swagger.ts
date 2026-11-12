/** Swagger contracts for the feature 74 import and list routes (kept out of the controllers). */
import { applyDecorators } from '@nestjs/common';
import {
  ApiExtraModels,
  ApiHeader,
  ApiOperation,
  ApiResponse,
  getSchemaPath,
} from '@nestjs/swagger';
import { ProviderDataExchangeImportRefusalDto } from './dto/provider-data-exchange-import.dto';
import {
  ProviderDataExchangeExportSnapshotPageDto,
  ProviderDataExchangeRecipientPageDto,
  ProviderDataExchangeSubmissionPageDto,
} from './dto/provider-data-exchange-list.dto';

const IDEMPOTENCY = 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST';

const refusalSchema = (code: string) => ({
  type: 'object',
  properties: {
    success: { type: 'boolean', example: false },
    error: {
      type: 'object',
      properties: {
        code: { type: 'string', example: code },
        message: { type: 'string' },
        details: { $ref: getSchemaPath(ProviderDataExchangeImportRefusalDto) },
      },
    },
  },
});

export const ApiImportResults = () =>
  applyDecorators(
    ApiExtraModels(ProviderDataExchangeImportRefusalDto),
    ApiOperation({
      summary:
        'Evaluate an inbound exam result, identity result or external ledger entry (refused in release 1; never auto-posted)',
    }),
    ApiHeader({
      name: 'Idempotency-Key',
      required: false,
      description: 'Shared IdempotencyInterceptor key; the body intent_id is the durable replay key',
    }),
    ApiResponse({
      status: 201,
      description:
        'Reserved. No import connection is admitted in release 1 (O-74-3), so this route never answers 2xx; nothing is persisted as authoritative.',
    }),
    ApiResponse({
      status: 403,
      description: 'CAPABILITY_REQUIRED (exchange.import.create, deny-by-default)',
    }),
    ApiResponse({
      status: 409,
      description: `AMBIGUOUS_IDENTITY (name/text-keyed or multi-learner record), INTEGRATION_CANDIDATE_NOT_ADMITTED (even an exact identifier match) or ${IDEMPOTENCY}; denial audited without payload`,
      schema: refusalSchema('EXCHANGE.IDENTITY.AMBIGUOUS'),
    }),
    ApiResponse({
      status: 422,
      description:
        'IDENTITY_MAPPING_REQUIRED: no verified identifier mapping effective on the record date',
      schema: refusalSchema('EXCHANGE.IDENTITY.MAPPING_REQUIRED'),
    }),
  );

export const ApiListRecipients = () =>
  applyDecorators(
    ApiOperation({
      summary:
        'Recipients of this school with verification state and purposes (address never echoed)',
    }),
    ApiResponse({ status: 200, type: ProviderDataExchangeRecipientPageDto }),
    ApiResponse({ status: 403, description: 'CAPABILITY_REQUIRED (exchange.recipient.manage)' }),
  );

export const ApiListSubmissions = () =>
  applyDecorators(
    ApiOperation({ summary: 'Submissions of this school, newest first, at most 100 per page' }),
    ApiResponse({ status: 200, type: ProviderDataExchangeSubmissionPageDto }),
    ApiResponse({ status: 403, description: 'CAPABILITY_REQUIRED (exchange.submission.read)' }),
  );

export const ApiListExportSnapshots = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Export snapshots of this school with snapshot time and completeness',
    }),
    ApiResponse({ status: 200, type: ProviderDataExchangeExportSnapshotPageDto }),
    ApiResponse({ status: 403, description: 'CAPABILITY_REQUIRED (export.generate)' }),
  );
