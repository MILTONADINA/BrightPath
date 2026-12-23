import type { Prisma } from '@prisma/client';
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

/**
 * AC8: whether the one `profiles.status` of this identity is this tenant's
 * alone to change. A source answers true only if it proves that the identity
 * holds no role or live grant outside the tenant, and it MUST NOT do so by
 * reading another tenant inside the request (INV-TENANCY-001). None exists, so
 * the shipped binding reads nothing and proves nothing: every change is refused.
 */
export type AccountStatusCustody = (
  tx: Prisma.TransactionClient,
  tenantId: string,
  subjectId: string,
) => Promise<boolean>;

export const ACCOUNT_STATUS_CUSTODY = Symbol('ACCOUNT_STATUS_CUSTODY');
export const UNPROVEN_STATUS_CUSTODY: AccountStatusCustody = () =>
  Promise.resolve(false);

export const ACCOUNT_STATUS_CUSTODY_PROVIDER = {
  provide: ACCOUNT_STATUS_CUSTODY,
  useValue: UNPROVEN_STATUS_CUSTODY,
};
