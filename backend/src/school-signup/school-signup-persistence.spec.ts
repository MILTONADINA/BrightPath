import { PrismaClient } from '@prisma/client';
import {
  prismaSchoolSignupStore,
  providerSignupIdentity,
} from '../domain-persistence/tenant-provisioning-self-store.helper';
import { grantSignupFounder } from './school-signup-grant.helper';
import { PolicySignupFounderIssuer } from './school-signup-policy-issuer.helper';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
import { schoolInput } from './school-signup.spec-helper';
import type { SignupPolicy, SignupScope } from './school-signup.ports';

const mockDb = {
  $queryRaw: jest.fn(),
  $executeRaw: jest.fn(),
  $transaction: jest.fn(),
  country_presets: { findUnique: jest.fn() },
  tenants: { create: jest.fn() },
  organizations: { create: jest.fn() },
  schools: { create: jest.fn() },
  profiles: { updateMany: jest.fn(), findFirst: jest.fn() },
  public_users: { findFirst: jest.fn(), createMany: jest.fn() },
  access_grants: { create: jest.fn() },
  access_grant_events: { create: jest.fn() },
  audit_logs: { create: jest.fn() },
};
jest.mock('@prisma/client', () => ({
  ...jest.requireActual<typeof import('@prisma/client')>('@prisma/client'),
  PrismaClient: jest.fn(() => mockDb),
}));
const scope: SignupScope = {
  signupId: 'signup-1',
  tenantId: 'tenant-1',
  rootOrganizationId: 'root-1',
  organizationId: 'leaf-1',
  schoolId: 'school-1',
};
const policy: SignupPolicy = {
  version: 1,
  maxSchoolsPerPerson: 1,
  maxSchoolsPerEmail: 1,
  duplicateNameAction: 'flag',
};
let missingPolicy = false;
let missingProfile = false;
let existingTenant: string | null = null;
const now = new Date('2026-12-22T12:00:00Z');
function setup() {
  const db = new PrismaClient();
  const authority = { authorize: jest.fn(() => Promise.resolve('grantor-1')) };
  return { db, authority, store: prismaSchoolSignupStore(db, authority) };
}
beforeEach(() => {
  jest.clearAllMocks();
  missingPolicy = false;
  missingProfile = false;
  existingTenant = null;
  mockDb.$transaction.mockImplementation((work) => work(mockDb));
  mockDb.$queryRaw.mockImplementation(
    (sql: TemplateStringsArray | { text: string }) => {
      const text = Array.isArray(sql)
        ? sql.join('?')
        : 'text' in sql
          ? sql.text
          : '';
      // As Prisma does: `$queryRaw` cannot read a void column (INV-CONC-037).
      if (text.includes('pg_advisory_xact_lock'))
        return Promise.reject(
          new Error('Failed to deserialize column of type void'),
        );
      if (text.includes('SELECT request, result')) return Promise.resolve([]);
      if (text.includes('school_signup_policy_versions'))
        return Promise.resolve(missingPolicy ? [] : [policy]);
      if (text.includes('AS person'))
        return Promise.resolve([{ person: 0, email: 0 }]);
      if (text.includes('SELECT d.id')) return Promise.resolve([]);
      if (text.includes('AS duplicate'))
        return Promise.resolve([{ duplicate: false }]);
      if (text.includes('gen_random_uuid'))
        return Promise.resolve([{ id: 'signup-1' }]);
      if (text.includes('SELECT tenant_id'))
        return Promise.resolve(
          missingProfile ? [] : [{ tenant_id: existingTenant }],
        );
      if (text.includes('transaction_timestamp'))
        return Promise.resolve([{ now }]);
      if (text.includes('FROM auth.users'))
        return Promise.resolve([{ email: 'a@example.test' }]);
      throw new Error(`Unexpected query: ${text}`);
    },
  );
  mockDb.$executeRaw.mockResolvedValue(1);
  mockDb.country_presets.findUnique.mockResolvedValue({
    id: 'KE',
    currency: 'KES',
    timezone: 'Africa/Nairobi',
  });
  mockDb.tenants.create.mockResolvedValue({ id: 'tenant-1' });
  mockDb.organizations.create.mockResolvedValue({ id: 'leaf-1' });
  mockDb.schools.create.mockResolvedValue({ id: 'school-1' });
  mockDb.profiles.updateMany.mockResolvedValue({ count: 1 });
  mockDb.profiles.findFirst.mockResolvedValue({
    email: 'a@example.test',
    full_name: 'Practice Founder',
    phone: null,
  });
  mockDb.public_users.findFirst.mockResolvedValue(null);
  mockDb.public_users.createMany.mockResolvedValue({ count: 1 });
  mockDb.access_grants.create.mockResolvedValue({ id: 'grant-1' });
  mockDb.access_grant_events.create.mockResolvedValue({ id: 'event-1' });
  mockDb.audit_logs.create.mockResolvedValue({ id: 'audit-1' });
});

it('binds every store operation and grant/trial persistence to the same Prisma transaction', async () => {
  const { db, authority, store } = setup();
  const result = {
    ...scope,
    grantId: 'grant-1',
    duplicateReviewRequired: false,
    trialStartsAt: now.toISOString(),
    trialEndsAt: '2027-01-21T12:00:00.000Z',
  };
  await store.transaction(async (tx) => {
    expect(tx.connection).toBe(db);
    await tx.lock(['z', 'a']);
    expect(
      await providerSignupIdentity.confirmedEmail(tx.connection, 'founder-a'),
    ).toBe('a@example.test');
    expect(await tx.replay('founder-a', 'idem-0001')).toBeNull();
    expect(await tx.policy()).toEqual(policy);
    expect(await tx.counts('founder-a', 'a@example.test')).toEqual({
      person: 0,
      email: 0,
    });
    expect(
      await tx.decision('founder-a', 'a@example.test', 'idem-0001'),
    ).toBeNull();
    expect(await tx.duplicate('school', 'KE')).toBe(false);
    const created = await tx.create(schoolInput);
    expect(created).toEqual({ ...scope, rootOrganizationId: 'leaf-1' });
    await tx.bindFounder(scope, 'founder-a');
    expect(await tx.grantFounder(scope, 'founder-a')).toBe('grant-1');
    await tx.finish({
      subject: 'founder-a',
      email: 'a@example.test',
      idempotencyKey: 'idem-0001',
      request: 'request-1',
      policyVersion: 1,
      decisionId: null,
      normalizedName: 'school',
      country: 'KE',
      expectedStudentCount: 80,
      result,
    });
  });
  expect(authority.authorize).toHaveBeenCalledWith(db, scope, 'founder-a');
  expect(mockDb.access_grants.create).toHaveBeenCalledWith({
    data: expect.objectContaining({
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      principal_id: 'founder-a',
      granted_by: 'grantor-1',
      scope_kind: 'SCHOOL',
      role: 'school_administrator',
      operations: [...ROLE_CAPABILITIES.school_administrator],
    }),
    select: { id: true },
  });
  expect(mockDb.access_grant_events.create).toHaveBeenCalledWith({
    data: expect.objectContaining({
      actor_id: 'grantor-1',
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      grant_id: 'grant-1',
    }),
  });
  expect(mockDb.audit_logs.create).toHaveBeenCalledWith({
    data: expect.objectContaining({
      tenant_id: scope.tenantId,
      user_id: 'founder-a',
      action: 'school.signup.founder_granted',
    }),
  });
  const sql = mockDb.$executeRaw.mock.calls
    .map(([parts]) => (Array.isArray(parts) ? parts.join('?') : parts.text))
    .join('\n');
  expect(sql).toContain('INSERT INTO public.school_signup_commits');
  expect(sql).toContain('INSERT INTO public.school_signup_memberships');
});
it('replays only a stored answer of the version 1 shape (FR-008)', async () => {
  const { store } = setup();
  const id = '00000000-0000-4000-8000-000000000001';
  const result = {
    signupId: id,
    tenantId: id,
    rootOrganizationId: id,
    organizationId: id,
    schoolId: id,
    grantId: id,
    duplicateReviewRequired: false,
    trialStartsAt: now.toISOString(),
    trialEndsAt: now.toISOString(),
  };
  const replay = () =>
    store.transaction((tx) => tx.replay('founder-a', 'idem-0001'));
  mockDb.$queryRaw.mockResolvedValueOnce([{ request: '{}', result }]);
  await expect(replay()).resolves.toEqual({ request: '{}', result });
  mockDb.$queryRaw.mockResolvedValueOnce([{ request: '{}', result: {} }]);
  await expect(replay()).rejects.toThrow('SCHOOL_SIGNUP_RESULT_INVALID');
});

it('builds a group root plus exactly one school leaf without granting the root', async () => {
  const { store } = setup();
  mockDb.organizations.create
    .mockResolvedValueOnce({ id: 'root-1' })
    .mockResolvedValueOnce({ id: 'leaf-1' });
  await store.transaction(async (tx) => {
    expect(await tx.create({ ...schoolInput, topology: 'group' })).toEqual(
      scope,
    );
  });
  expect(
    mockDb.organizations.create.mock.calls.map(([call]) => call.data),
  ).toEqual([
    expect.objectContaining({
      tenant_id: 'tenant-1',
      type: 'group',
      parent_organization_id: null,
    }),
    expect.objectContaining({
      tenant_id: 'tenant-1',
      type: 'school',
      parent_organization_id: 'root-1',
    }),
  ]);
});
it('fails closed without policy, country, profile or successful membership CAS', async () => {
  const { store } = setup();
  missingPolicy = true;
  await expect(store.transaction((tx) => tx.policy())).rejects.toThrow(
    'SCHOOL_SIGNUP_POLICY_UNAVAILABLE',
  );
  mockDb.country_presets.findUnique.mockResolvedValueOnce(null);
  await expect(
    store.transaction((tx) => tx.create(schoolInput)),
  ).rejects.toThrow('Country is not in the platform catalogue');
  missingProfile = true;
  await expect(
    store.transaction((tx) => tx.bindFounder(scope, 'founder-a')),
  ).rejects.toThrow('SCHOOL_SIGNUP_PROFILE_REQUIRED');
  missingProfile = false;
  mockDb.profiles.updateMany.mockResolvedValueOnce({ count: 0 });
  await expect(
    store.transaction((tx) => tx.bindFounder(scope, 'founder-a')),
  ).rejects.toThrow('SCHOOL_SIGNUP_MEMBERSHIP_CHANGED');
});
it('never reparents an existing profile for an operator-approved additional membership', async () => {
  const { store } = setup();
  existingTenant = 'tenant-original';
  await store.transaction((tx) => tx.bindFounder(scope, 'founder-a'));
  expect(mockDb.profiles.updateMany).not.toHaveBeenCalled();
  expect(mockDb.$executeRaw).toHaveBeenCalledTimes(2);
});
it('issues the first administrator from an immutable policy identity, with provenance and mandatory MFA', async () => {
  const { db } = setup();
  mockDb.$queryRaw
    .mockResolvedValueOnce([{ id: 'policy-1', version: 1 }])
    .mockResolvedValueOnce([{ now }]);
  expect(
    await new PolicySignupFounderIssuer().issue(db, scope, 'founder-a'),
  ).toBe('grant-1');
  expect(mockDb.access_grants.create).toHaveBeenCalledWith({
    data: expect.objectContaining({
      granted_by: 'policy-1',
      mfa_condition: 'REQUIRED',
    }),
    select: { id: true },
  });
  expect(mockDb.$executeRaw.mock.calls.at(-1)).toContain('policy-1');
  expect(mockDb.$executeRaw.mock.calls.at(-1)).toContain(1);
});
it('refuses missing policy authority and a policy identity masquerading as the founder', async () => {
  const { db } = setup();
  for (const rows of [[], [{ id: 'founder-a', version: 1 }]]) {
    mockDb.$queryRaw.mockResolvedValueOnce(rows);
    await expect(
      new PolicySignupFounderIssuer().issue(db, scope, 'founder-a'),
    ).rejects.toThrow('SCHOOL_SIGNUP_POLICY_ISSUER_REFUSED');
  }
  expect(mockDb.access_grants.create).not.toHaveBeenCalled();
});
it.each(['', 'founder-a'])(
  'refuses missing/self grant authority before grant writes',
  async (grantor) => {
    const { db } = setup();
    await expect(
      grantSignupFounder(db, scope, 'founder-a', grantor),
    ).rejects.toThrow('SCHOOL_SIGNUP_GRANT_AUTHORITY_REQUIRED');
    expect(mockDb.access_grants.create).not.toHaveBeenCalled();
  },
);
it('reads a repeat submission for this founder or owner email, name and country only', async () => {
  const { store } = setup();
  mockDb.$queryRaw.mockResolvedValueOnce([{ duplicate: true }]);
  await expect(
    store.transaction((tx) =>
      tx.ownDuplicate('founder-a', 'a@example.test', 'founders school', 'KE'),
    ),
  ).resolves.toBe(true);
  const [strings, ...values] = mockDb.$queryRaw.mock.calls.at(-1) as [
    string[],
    ...string[],
  ];
  expect(strings.join('?')).toContain(
    '(founder_subject = ?::uuid OR verified_email = ?)',
  );
  expect(values).toEqual([
    'founder-a',
    'a@example.test',
    'founders school',
    'KE',
  ]);
});
