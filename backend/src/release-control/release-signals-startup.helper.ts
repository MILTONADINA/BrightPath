import {
  ReleaseSignal,
  TYPED_OFFLINE_SIGNALS,
  signalDefects,
} from '../common/release-global-ac.helper';

/**
 * Feature 39 FR-014 / BP_GLOBAL_AC_011 (APPLIES, binding now): every release
 * signal names its owner, threshold and runbook. A defective signal set fails
 * startup closed in EVERY runtime: the set is compiled, so a defect is a build
 * defect, never a runtime toggle.
 */
export const RELEASE_SIGNALS_REFUSED = 'RELEASE.SIGNALS.REFUSED';

export function assertReleaseSignals(
  signals: readonly ReleaseSignal[] = TYPED_OFFLINE_SIGNALS,
): void {
  const defects = signalDefects(signals);
  if (defects.length > 0) {
    throw new Error(
      `${RELEASE_SIGNALS_REFUSED}: signals missing owner/threshold/runbook: ${defects.join(', ')}`,
    );
  }
}
