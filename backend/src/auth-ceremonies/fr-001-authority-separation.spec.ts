import {
  type AuthorizationSources,
  buildAuthorizationSnapshot,
} from './authorization-snapshot.helper';
import { decideOperation } from './capability-decision.helper';

// FR-001 (BP-BLUEPRINT-0100-001): authentication, principal binding and
// authorization are separate authority. A valid provider subject with no live
// school/resource capability gets no business access; a token role label or a
// parent requirement cannot enable an operation.

const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '20000000-0000-4000-8000-000000000001';
const SUBJECT = '30000000-0000-4000-8000-000000000001';

function sources(grants: string[]): AuthorizationSources {
  return {
    user: async () => ({ active: true, tenantId: TENANT }),
    tenant: async () => ({ active: true, subscriptionActive: true }),
    grants: async () => grants,
    revoked: async () => false,
  };
}

const need = {
  capability: 'identity.link',
  tenantId: TENANT,
  leafSchoolId: SCHOOL,
};

describe('FR-001 authority separation', () => {
  it('denies a valid provider subject with no live capability', async () => {
    const s = await buildAuthorizationSnapshot(sources([]), {
      subjectId: SUBJECT,
      assurance: 'aal2',
      leafSchoolId: SCHOOL,
    });
    expect(decideOperation(s, need)).toEqual({
      allowed: false,
      reason: 'NO_CAPABILITY',
    });
  });

  it('ignores a role label carried by the token', async () => {
    const s = await buildAuthorizationSnapshot(sources([]), {
      subjectId: SUBJECT,
      assurance: 'aal2',
      leafSchoolId: SCHOOL,
    });
    const tokenWithRole = {
      ...s,
      role: 'platform_admin',
      roles: ['owner', 'admin'],
    };
    expect(decideOperation(tokenWithRole, need)).toEqual({
      allowed: false,
      reason: 'NO_CAPABILITY',
    });
  });

  it('does not let a parent or neighbouring capability enable the operation', async () => {
    const s = await buildAuthorizationSnapshot(
      sources(['identity', 'identity.*', 'identity.unlink']),
      {
        subjectId: SUBJECT,
        assurance: 'aal2',
        leafSchoolId: SCHOOL,
      },
    );
    expect(decideOperation(s, need).allowed).toBe(false);
  });

  it('allows only with the exact capability in the exact tenant and leaf school', async () => {
    const s = await buildAuthorizationSnapshot(sources(['identity.link']), {
      subjectId: SUBJECT,
      assurance: 'aal2',
      leafSchoolId: SCHOOL,
    });
    expect(decideOperation(s, need)).toEqual({ allowed: true });
    expect(decideOperation(s, { ...need, leafSchoolId: null }).allowed).toBe(
      false,
    );
    expect(decideOperation(s, { ...need, tenantId: SCHOOL }).allowed).toBe(
      false,
    );
  });

  it('denies without a principal (no live user row)', async () => {
    const s = await buildAuthorizationSnapshot(
      { ...sources(['identity.link']), user: async () => null },
      { subjectId: SUBJECT, assurance: 'aal2', leafSchoolId: SCHOOL },
    );
    expect(decideOperation(s, need)).toEqual({
      allowed: false,
      reason: 'NO_PRINCIPAL',
    });
  });
});
