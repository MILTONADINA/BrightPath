import { isReleaseRestrictedRuntime } from '../../common/guards/release-admission.guard';
import type { EvidenceReleaseAdmission } from './evidence-contract';

/** WIRE_PREREQUISITE is absent: wire stays refused in every runtime. */
const ADMITTED: ReadonlySet<string> = new Set([
  'METRIC_VALUES',
  'GEOGRAPHY',
  'JOURNEY',
]);

/**
 * PROVISIONAL (feature 49 "Stored holders"): the governed evidence of J177 to
 * J179 is admitted only where the runtime is literally not release-restricted.
 */
export function evidenceReleaseAdmission(
  environment: Readonly<Record<string, string | undefined>> = process.env,
): EvidenceReleaseAdmission {
  return {
    isAdmitted: (_ctx, family) =>
      Promise.resolve(
        ADMITTED.has(family) &&
          isReleaseRestrictedRuntime(environment) === false,
      ),
  };
}
