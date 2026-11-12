import type {
  DisposalMethod,
  DisposalRecord,
  DisposalState,
} from '@/lib/api/asset-journeys-aftercare';

/**
 * What this screen knows about one disposal. Fields the server has not told
 * us are null (an approver who opens a disposal by reference knows only its
 * id); nothing is assumed, and the server enforces every step.
 */
export interface DisposalContext {
  id: string;
  assetId: string | null;
  method: DisposalMethod | null;
  state: DisposalState | null;
  requestedBy: string | null;
  reversalPreconditions: 'PASS' | 'FAIL' | null;
}

export function contextFromRecord(r: DisposalRecord): DisposalContext {
  return {
    id: r.id,
    assetId: r.asset_id,
    method: r.method,
    state: r.state,
    requestedBy: r.requested_by,
    reversalPreconditions: r.reversal_preconditions ?? null,
  };
}

export function openedByReference(id: string, method: DisposalMethod | null): DisposalContext {
  return { id, assetId: null, method, state: null, requestedBy: null, reversalPreconditions: null };
}

/** Disposed is terminal for availability: never labelled as available. */
export const DISPOSAL_STATE_LABEL: Record<DisposalState, string> = {
  REVIEWED: 'Reviewed — awaiting independent approval',
  APPROVED: 'Approved — awaiting evidence and reconciliation',
  REFUSED: 'Refused — not disposed; history kept',
  DISPOSED: 'Disposed — not available',
  REVERSED: 'Disposal reversed — original facts kept',
};

export const DISPOSAL_STATE_COLOR: Record<DisposalState, 'default' | 'info' | 'warning' | 'error' | 'success'> = {
  REVIEWED: 'info',
  APPROVED: 'warning',
  REFUSED: 'default',
  DISPOSED: 'error',
  REVERSED: 'success',
};

export const DISPOSAL_METHOD_LABEL: Record<DisposalMethod, string> = {
  TRANSFER: 'Transfer',
  SALE: 'Sale',
  DONATION: 'Donation',
  DESTRUCTION: 'Destruction',
};
