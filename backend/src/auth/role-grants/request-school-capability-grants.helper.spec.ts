import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import { rememberSchoolGrants } from '../leaf-school-resolution.helper';
import { requestSchoolCapabilityGrants } from './request-school-capability-grants.helper';
import {
  schoolCapabilityGrantsFrom,
  type SchoolGrantRead,
} from './school-capability-grants.helper';

// INV-SCALE-001: SchoolCapabilityGuard reuses the grant rows THIS request's
// snapshot already read, only for the same subject and tenant, and otherwise
// reads the grant store live with the full predicate.

const TENANT_A = '10000000-0000-4000-8000-00000000a001';
const TENANT_B = '10000000-0000-4000-8000-00000000b001';
const SCHOOL = '20000000-0000-4000-8000-00000000a001';
const PRINCIPAL = '30000000-0000-4000-8000-00000000a001';
const OTHER = '30000000-0000-4000-8000-00000000a002';

const ATTENDANCE = 'BP-ATTENDANCE-PROJECTION-001' as const;

function read(over: Partial<SchoolGrantRead> = {}): SchoolGrantRead {
  return {
    roles: [
      'school_administrator',
      'teacher',
      'finance_preparer',
      'finance_approver',
    ],
    rows: [{ organizationId: SCHOOL, role: 'teacher' }],
    complete: true,
    ...over,
  };
}

function liveClient() {
  const calls: string[] = [];
  const client = {
    access_grants: {
      findMany: jest.fn(() => {
        calls.push('access_grants.findMany');
        return Promise.resolve([]);
      }),
    },
    access_grant_revocations: {
      findMany: jest.fn(() => Promise.resolve([])),
    },
    organizations: { findMany: jest.fn(() => Promise.resolve([])) },
  };
  return { calls, client: client as never };
}

function requestWith(
  fields: {
    subjectId: string;
    principalTenantId: string;
    schoolGrants: SchoolGrantRead | null;
  } | null,
): object {
  const req = {};
  if (fields) {
    const { schoolGrants, ...rest } = fields;
    const snapshot = rememberSchoolGrants(
      Object.freeze({ kind: 'request', ...rest }),
      schoolGrants,
    );
    attachSnapshot(req, snapshot as never);
  }
  return req;
}

const input = {
  tenantId: TENANT_A,
  principalId: PRINCIPAL,
  capabilities: [ATTENDANCE],
};

describe('requestSchoolCapabilityGrants (INV-SCALE-001 request-scoped reuse)', () => {
  it('derives the grants from the snapshot read of the same subject and tenant, issuing no read', async () => {
    const { calls, client } = liveClient();
    const req = requestWith({
      subjectId: PRINCIPAL,
      principalTenantId: TENANT_A,
      schoolGrants: read(),
    });
    await expect(
      requestSchoolCapabilityGrants(client, req, input),
    ).resolves.toEqual([
      { organizationId: SCHOOL, role: 'teacher', capability: ATTENDANCE },
    ]);
    expect(calls).toEqual([]);
  });

  it('a snapshot read with no live row answers no grant (a revoked grant is not resurrected)', async () => {
    const { calls, client } = liveClient();
    const req = requestWith({
      subjectId: PRINCIPAL,
      principalTenantId: TENANT_A,
      schoolGrants: read({ rows: [] }),
    });
    await expect(
      requestSchoolCapabilityGrants(client, req, input),
    ).resolves.toEqual([]);
    expect(calls).toEqual([]);
  });

  it.each([
    ['another tenant', { subjectId: PRINCIPAL, principalTenantId: TENANT_B }],
    ['another subject', { subjectId: OTHER, principalTenantId: TENANT_A }],
  ])(
    'a snapshot of %s is never reused: the grant store is read live',
    async (_label, who) => {
      const { calls, client } = liveClient();
      const req = requestWith({ ...who, schoolGrants: read() });
      await expect(
        requestSchoolCapabilityGrants(client, req, input),
      ).resolves.toEqual([]);
      expect(calls).toEqual(['access_grants.findMany']);
    },
  );

  it.each([
    ['no snapshot', null],
    [
      'a snapshot that issued no grant read (label principal)',
      { subjectId: PRINCIPAL, principalTenantId: TENANT_A, schoolGrants: null },
    ],
    [
      'an incomplete (row-capped) read',
      {
        subjectId: PRINCIPAL,
        principalTenantId: TENANT_A,
        schoolGrants: read({ complete: false }),
      },
    ],
    [
      'a read that did not cover the roles holding the capability',
      {
        subjectId: PRINCIPAL,
        principalTenantId: TENANT_A,
        schoolGrants: read({ roles: ['finance_preparer'] }),
      },
    ],
  ])('%s: the grant store is read live', async (_label, snapshot) => {
    const { calls, client } = liveClient();
    await expect(
      requestSchoolCapabilityGrants(client, requestWith(snapshot), input),
    ).resolves.toEqual([]);
    expect(calls).toEqual(['access_grants.findMany']);
  });
});

it('a read remembered for another request snapshot never answers this request', async () => {
  const { calls, client } = liveClient();
  rememberSchoolGrants(
    Object.freeze({ kind: 'request', subjectId: PRINCIPAL }),
    read(),
  );
  const req = requestWith({
    subjectId: PRINCIPAL,
    principalTenantId: TENANT_A,
    schoolGrants: null,
  });
  await expect(
    requestSchoolCapabilityGrants(client, req, input),
  ).resolves.toEqual([]);
  expect(calls).toEqual(['access_grants.findMany']);
});

describe('schoolCapabilityGrantsFrom', () => {
  it('keeps only rows whose role holds a requested capability', () => {
    expect(
      schoolCapabilityGrantsFrom(
        read({
          rows: [
            { organizationId: SCHOOL, role: 'finance_preparer' },
            { organizationId: SCHOOL, role: 'school_administrator' },
          ],
        }),
        [ATTENDANCE],
      ),
    ).toEqual([
      {
        organizationId: SCHOOL,
        role: 'school_administrator',
        capability: ATTENDANCE,
      },
    ]);
  });

  it('a capability no school role holds answers no grant', () => {
    expect(
      schoolCapabilityGrantsFrom(read(), ['BP-TENANT-PROVISION-001']),
    ).toEqual([]);
  });
});
