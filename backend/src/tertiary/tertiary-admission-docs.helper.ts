import { applyDecorators } from '@nestjs/common';
import { ApiCreatedResponse, ApiResponse } from '@nestjs/swagger';
import { TertiaryAdmissionDecisionView } from './dto/tertiary-admission-response.dto';

/**
 * OpenAPI responses of `POST tertiary/applications/:id/decisions`: the
 * recorded (or replayed) decision and the documented refusals.
 */
export function ApiAdmissionDecisionCreated() {
  return applyDecorators(
    ApiCreatedResponse({
      type: TertiaryAdmissionDecisionView,
      description: 'Decision recorded (or replayed)',
    }),
    ApiResponse({
      status: 403,
      description: 'TERTIARY.REVIEWER.CONFLICT_OF_INTEREST',
    }),
    ApiResponse({
      status: 409,
      description:
        'TERTIARY.POLICY.MISSING, TERTIARY.POLICY.STALE or TERTIARY.STATE.CONFLICT',
    }),
    ApiResponse({
      status: 422,
      description: 'TERTIARY.DECISION.SCORE_ONLY or TERTIARY.EVIDENCE.INVALID',
    }),
  );
}
