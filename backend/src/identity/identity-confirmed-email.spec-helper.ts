import { lockingTx } from '../auth/role-grants/platform-account-lock.spec-helper';

/**
 * AUTH-004: acceptance reads the provider-confirmed address inside its
 * transaction (auth.users.email_confirmed_at IS NOT NULL). A transaction
 * double that models a confirmed account answers that one query with the
 * confirmed address; a double with `null` models an unconfirmed account.
 */
export function confirmedEmailQuery(email: string | null) {
  return jest.fn(() => Promise.resolve(email === null ? [] : [{ email }]));
}

/**
 * `$transaction` double for a refusal that happens inside the accept
 * transaction (an unconfirmed address): the tenant is open, the provider
 * knows no confirmed address, and nothing is written.
 */
export function unconfirmedAcceptTransaction() {
  const tx = {
    // INV-AUTHZ-356: the accepting person holds no platform grant.
    access_grants: { findMany: jest.fn(() => Promise.resolve([])) },
    tenants: {
      findUnique: jest.fn(() =>
        Promise.resolve({ id: 't', status: 'active', is_active: true }),
      ),
    },
    tenant_restrictions: { findMany: jest.fn(() => Promise.resolve([])) },
    entitlement_suspensions: { findMany: jest.fn(() => Promise.resolve([])) },
    tenant_cancellations: { findFirst: jest.fn(() => Promise.resolve(null)) },
    $queryRaw: confirmedEmailQuery(null),
  };
  return jest.fn((fn: (t: typeof tx) => Promise<unknown>) => fn(lockingTx(tx)));
}
