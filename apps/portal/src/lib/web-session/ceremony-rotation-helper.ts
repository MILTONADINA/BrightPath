import { WebSessionError } from '@/lib/api/auth/web-session-helpers';
import { clearCsrfProof, isCsrfProofShape, setCsrfProof } from './csrf-proof';
import type { BffSessionState } from './bff-session-types';

/** INV-SEC-217: only a fresh, validated status may continue a rotated ceremony. */
export async function reconcileCeremonyRotation(
  csrfToken: string | undefined,
  readFreshStatus: () => Promise<BffSessionState>,
  isCurrent: () => boolean,
): Promise<void> {
  clearCsrfProof();
  try {
    if (csrfToken !== undefined && !isCsrfProofShape(csrfToken)) throw new WebSessionError('denied', 401);
    const state = await readFreshStatus();
    if (!isCurrent() || state.kind !== 'authenticated') {
      throw new WebSessionError(state.kind === 'unavailable' ? 'unavailable' : 'denied',
        state.kind === 'unavailable' ? 503 : 401);
    }
    // The verify response names the handle it rotated; older reads have no authority over it.
    if (csrfToken !== undefined) setCsrfProof(csrfToken);
  } catch (error) {
    if (isCurrent()) clearCsrfProof();
    throw error;
  }
}
