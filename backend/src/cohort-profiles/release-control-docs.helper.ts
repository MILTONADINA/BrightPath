import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';
import { SkipIdempotency } from '../common/skip-idempotency.decorator';
import {
  ReleaseManifestTransitionView,
  ReleaseManifestView,
} from './dto/cohort-profiles-response.dto';

const VERIFY_REFUSALS =
  'RELEASE.KEY.UNKNOWN, RELEASE.KEY.REVOKED, RELEASE.KEY.EXPIRED, RELEASE.SIGNATURE.INVALID, ' +
  'RELEASE.QUORUM.INSUFFICIENT, RELEASE.SEQUENCE.REPLAY, RELEASE.ENV.MISMATCH, ' +
  'RELEASE.WINDOW.INVALID, RELEASE.ROLLBACK.UNAUTHORIZED, RELEASE.PROVENANCE.BROKEN';

/** The 403 refusals of the release-control routes (FR-061 adds the step-up). */
export const RELEASE_CONTROL_REFUSALS = `PROFILE.CAPABILITY.NOT_GRANTED, LIFECYCLE.STEP_UP.REQUIRED or ${VERIFY_REFUSALS}`;

/**
 * The responses of POST /control/manifests, out of the controller's cap. Both
 * writes skip the HTTP response cache: a repeat must pass the live grant and
 * second factor again and replays from its own stored intent.
 */
export function ApiManifestAdmittedCreated() {
  return applyDecorators(
    SkipIdempotency(),
    ApiResponse({
      status: 201,
      type: ReleaseManifestView,
      description: 'Admitted or replayed',
    }),
    ApiResponse({ status: 409, description: 'PROFILE.INTENT.CONFLICT' }),
    ApiResponse({ status: 422, description: 'RELEASE.MANIFEST.INVALID' }),
  );
}

/**
 * Typed 201 of POST /control/manifests/:id/transitions (INV-CONTRACT-023),
 * kept out of CohortProfileReleaseControlController so it stays under its
 * 150-line cap. The status is unchanged; the body is the `manifest_transitions`
 * row the service selects, first write and intent replay alike.
 */
export function ApiManifestTransitionCreated() {
  return applyDecorators(
    SkipIdempotency(),
    ApiResponse({
      status: 201,
      type: ReleaseManifestTransitionView,
      description: 'Transitioned or replayed',
    }),
  );
}
