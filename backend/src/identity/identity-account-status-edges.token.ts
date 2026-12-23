import {
  ACCOUNT_STATUS_REASON_CODES,
  ALLOWED_STATUS_EDGES,
} from './identity-account-status.rules';

/**
 * FR-016: the allowed-edge table the transition reads. Production binds the
 * reviewed constant, which is empty until DECISION::BP-ACCOUNT-STATUS-001 is
 * made. The token exists so a test can supply a test table; nothing reads it
 * from the environment, the database or a request.
 */
export type AccountStatusEdges = typeof ALLOWED_STATUS_EDGES;

export const ACCOUNT_STATUS_EDGES = Symbol('ACCOUNT_STATUS_EDGES');

export const ACCOUNT_STATUS_EDGES_PROVIDER = {
  provide: ACCOUNT_STATUS_EDGES,
  useValue: ALLOWED_STATUS_EDGES,
};

/** The closed reason list, bound the same way and empty in production. */
export type AccountStatusReasons = typeof ACCOUNT_STATUS_REASON_CODES;

export const ACCOUNT_STATUS_REASONS = Symbol('ACCOUNT_STATUS_REASONS');

export const ACCOUNT_STATUS_REASONS_PROVIDER = {
  provide: ACCOUNT_STATUS_REASONS,
  useValue: ACCOUNT_STATUS_REASON_CODES,
};
