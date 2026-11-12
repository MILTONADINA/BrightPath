import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { telemetryAdmitted } from './telemetry-inventory.helper';
import {
  TELEMETRY_RELEASE_MANIFEST,
  presentTelemetryKeys,
} from './telemetry-release-manifest';

/**
 * Feature 83 FR-004 / US-83.3: a backend analytics-event route answers the
 * single disabled-operation response, before any read or write, unless the
 * release manifest carries an approved ANALYTICS inventory with its provider
 * key present. An installed SDK or a route existing supplies no authority.
 * BP-ANALYTICS-EVENT-001 is list C (disabled), so today this always refuses.
 */
export function assertAnalyticsCollectionAdmitted(
  env: Readonly<Record<string, string | undefined>> = process.env,
): void {
  const admission = telemetryAdmitted(
    'ANALYTICS',
    TELEMETRY_RELEASE_MANIFEST,
    presentTelemetryKeys(env),
  );
  if (!admission.admitted) {
    throw new DomainException(
      ErrorCode.RELEASE_OPERATION_DISABLED,
      'This operation is not enabled in this release',
    );
  }
}
