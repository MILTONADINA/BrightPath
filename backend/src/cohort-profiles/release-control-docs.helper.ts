import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';
import { ReleaseManifestTransitionView } from './dto/cohort-profiles-response.dto';

/**
 * Typed 201 of POST /control/manifests/:id/transitions (INV-CONTRACT-023),
 * kept out of CohortProfileReleaseControlController so it stays under its
 * 150-line cap. The status is unchanged; the body is the `manifest_transitions`
 * row the service selects, first write and intent replay alike.
 */
export function ApiManifestTransitionCreated() {
  return applyDecorators(
    ApiResponse({
      status: 201,
      type: ReleaseManifestTransitionView,
      description: 'Transitioned or replayed',
    }),
  );
}
