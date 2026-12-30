import {
  attachSnapshot,
  type AuthorizationSources,
  buildAuthorizationSnapshot,
  readSnapshot,
} from './authorization-snapshot.helper';
import { decideOperation } from './capability-decision.helper';

// FR-014 (INV-TENANCY-001, ADR-006, INV-AUTHZ-022): every decision after
// authentication uses ONE immutable per-request snapshot of live user, tenant,
// leaf school, subscription, MFA and revocation state.

const TENANT = '10000000-0000-4000-8000-000000000003';
const SCHOOL = '20000000-0000-4000-8000-000000000003';
const SUBJECT = '30000000-0000-4000-8000-000000000003';

function live(
  over: Partial<{
    user: boolean;
    tenant: boolean;
    sub: boolean;
    revoked: boolean;
  }> = {},
) {
  const calls = { user: 0, tenant: 0, grants: 0, revoked: 0 };
  const src: AuthorizationSources = {
    user: async () => {
      calls.user++;
      return { active: over.user ?? true, tenantId: TENANT };
    },
    tenant: async () => {
      calls.tenant++;
      return {
        active: over.tenant ?? true,
        subscriptionActive: over.sub ?? true,
      };
    },
    grants: async () => {
      calls.grants++;
      return ['application.submit'];
    },
    revoked: async () => {
      calls.revoked++;
      return over.revoked ?? false;
    },
  };
  return { src, calls };
}

const session = {
  subjectId: SUBJECT,
  assurance: 'aal1' as const,
  leafSchoolId: SCHOOL,
};
const need = {
  capability: 'application.submit',
  tenantId: TENANT,
  leafSchoolId: SCHOOL,
};

describe('FR-014 one immutable per-request authorization snapshot', () => {
  it('is deep-frozen: no field or capability can be changed after it is taken', async () => {
    const s = await buildAuthorizationSnapshot(live().src, session);
    expect(Object.isFrozen(s)).toBe(true);
    expect(() => {
      (s as { tenantId: string }).tenantId = 'x';
    }).toThrow();
    expect(
      (s.capabilities as unknown as { add?: unknown }).add,
    ).toBeUndefined();
  });

  it('reads each live source once and attaches once per request', async () => {
    const { src, calls } = live();
    const req = {};
    attachSnapshot(req, await buildAuthorizationSnapshot(src, session));
    expect(calls).toEqual({ user: 1, tenant: 1, grants: 1, revoked: 1 });
    expect(() => attachSnapshot(req, readSnapshot(req)!)).toThrow();
  });

  it.each([
    [{ revoked: true }, 'REVOKED'],
    [{ tenant: false }, 'TENANT_INACTIVE'],
    [{ sub: false }, 'SUBSCRIPTION_INACTIVE'],
    [{ user: false }, 'NO_PRINCIPAL'],
  ])('denies on live state %j', async (over, reason) => {
    const s = await buildAuthorizationSnapshot(live(over).src, session);
    expect(decideOperation(s, need)).toMatchObject({ allowed: false, reason });
  });

  it('enforces aal2 from the verified session, not a client claim', async () => {
    const s = await buildAuthorizationSnapshot(live().src, session);
    expect(
      decideOperation(s, { ...need, minimumAssurance: 'aal2' }),
    ).toMatchObject({ reason: 'ASSURANCE' });
  });

  it('treats a null leaf school as no school, never a wildcard', async () => {
    const s = await buildAuthorizationSnapshot(live().src, {
      ...session,
      leafSchoolId: null,
    });
    expect(decideOperation(s, need)).toMatchObject({
      reason: 'SCOPE_MISMATCH',
    });
  });
});
