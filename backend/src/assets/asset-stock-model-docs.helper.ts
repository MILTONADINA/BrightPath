import { applyDecorators, type Type } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiExtraModels,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  getSchemaPath,
} from '@nestjs/swagger';

/**
 * Swagger contract for the feature 59 model routes, composed once so the
 * controller stays inside its line cap. Every route documents its 2xx body,
 * the deny-by-default capability refusal, the group-root leaf refusal and the
 * typed not-found code. Clients discriminate by `code`, never by HTTP status.
 */
const DENIALS = [
  ApiResponse({
    status: 403,
    description:
      'AUTH.ROLE.INSUFFICIENT (no grant source), ASSET.SCOPE.LEAF_GRANT_REQUIRED or ASSET.CLASS.NOT_ENABLED',
  }),
  ApiResponse({
    status: 503,
    description: 'RELEASE_AUTHORITY_UNAVAILABLE (operation not admitted)',
  }),
];

export function ApiModelReadOk(
  summary: string,
  type: Type<unknown>,
  notFound: string,
  param = true,
) {
  return applyDecorators(
    ApiOperation({ summary }),
    ...(param
      ? [ApiParam({ name: 'id', type: 'string', format: 'uuid' })]
      : []),
    ApiOkResponse({ type }),
    ApiResponse({ status: 404, description: notFound }),
    ...DENIALS,
  );
}

/** Valuation answers either the derived value or POLICY_MISSING (oneOf). */
export function ApiModelValuationOk(
  derived: Type<unknown>,
  missing: Type<unknown>,
) {
  return applyDecorators(
    ApiExtraModels(derived, missing),
    ApiOperation({
      summary:
        'Derived carrying value on asOf from the approved policy version; POLICY_MISSING until one exists',
    }),
    ApiParam({ name: 'id', type: 'string', format: 'uuid' }),
    ApiOkResponse({
      schema: {
        oneOf: [
          { $ref: getSchemaPath(derived) },
          { $ref: getSchemaPath(missing) },
        ],
      },
    }),
    ApiResponse({ status: 404, description: 'ASSET.REGISTER.NOT_FOUND' }),
    ...DENIALS,
  );
}

export function ApiModelOutcomeCreated(type: Type<unknown>) {
  return applyDecorators(
    ApiOperation({
      summary:
        'Record a final REJECTED, CANCELLED or INDETERMINATE handover outcome; ownership unchanged',
    }),
    ApiParam({ name: 'id', type: 'string', format: 'uuid' }),
    ApiCreatedResponse({ type, description: 'Outcome recorded or replayed' }),
    ApiResponse({
      status: 404,
      description: 'ASSET.CUSTODY.HANDOVER_NOT_FOUND',
    }),
    ApiResponse({
      status: 409,
      description:
        'ASSET.CUSTODY.OUTCOME_FINAL, ASSET.CUSTODY.OUTCOME_DUPLICATE or IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    }),
    ...DENIALS,
  );
}
