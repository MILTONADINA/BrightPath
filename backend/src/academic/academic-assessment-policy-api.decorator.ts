import { applyDecorators } from '@nestjs/common';
import {
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiServiceUnavailableResponse,
} from '@nestjs/swagger';

/**
 * The refusal shapes every BP-ASSESSMENT-POLICY-001 route answers, with the same descriptions
 * as the sibling academic controllers: no capability for the school (403), the identical
 * not-found body for unknown, foreign and out-of-scope ids (404, INV-AUTHZ-025) and the
 * release-authority gate (503).
 */
export const AssessmentPolicyRouteRefusals = () =>
  applyDecorators(
    ApiForbiddenResponse({ description: 'No capability for this school' }),
    ApiNotFoundResponse({
      description: 'Unknown, foreign or out-of-scope record (identical body)',
    }),
    ApiServiceUnavailableResponse({
      description:
        'RELEASE_AUTHORITY_UNAVAILABLE: not admitted by the release profile',
    }),
  );
