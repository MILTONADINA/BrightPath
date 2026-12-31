/**
 * The self-signed-up owner of record, written by the product's own sign-up
 * chain (signupTransaction bindFounder + PolicySignupFounderIssuer) into an
 * in-memory store. No user_roles row exists unless that chain writes one.
 */
import type { Prisma } from '@prisma/client';
import { signupTransaction } from '../domain-persistence/tenant-provisioning-self-store.helper';
import { PolicySignupFounderIssuer } from '../school-signup/school-signup-policy-issuer.helper';
import { scope } from '../tenancy-lifecycle/trial-lifecycle.spec-helper';

export const FOUNDER = '99999999-9999-4999-8999-999999999999';
const POLICY = '77777777-7777-4777-8777-777777777777';

type Row = Record<string, unknown>;

export interface FounderStore {
  profiles: Row[];
  access_grants: Row[];
  user_roles: Row[];
}

export async function founderStore(): Promise<FounderStore> {
  // The pre-school profile the sign-up leaves before a school is opened.
  const store: FounderStore = {
    profiles: [{ id: FOUNDER, tenant_id: null, organization_id: null }],
    access_grants: [],
    user_roles: [],
  };
  const tx = {
    $executeRaw: () => Promise.resolve(1),
    $queryRaw: (strings: TemplateStringsArray) => {
      const sql = strings.join('?');
      if (sql.includes('FROM public.profiles'))
        return Promise.resolve([{ tenant_id: store.profiles[0].tenant_id }]);
      if (sql.includes('school_signup_policy_versions'))
        return Promise.resolve([{ id: POLICY, version: 1 }]);
      return Promise.resolve([{ now: new Date(Date.now() - 1000) }]);
    },
    profiles: {
      updateMany: ({ data }: { data: Row }) => {
        Object.assign(store.profiles[0], data);
        return Promise.resolve({ count: 1 });
      },
      findFirst: () => Promise.resolve(null),
    },
    access_grants: {
      create: ({ data }: { data: Row }) => {
        const id = '66666666-6666-4666-8666-666666666666';
        store.access_grants.push({ id, ...data });
        return Promise.resolve({ id });
      },
    },
    access_grant_events: { create: () => Promise.resolve({}) },
    public_users: {
      findFirst: () => Promise.resolve(null),
      createMany: () => Promise.resolve({ count: 0 }),
    },
    audit_logs: { create: () => Promise.resolve({}) },
    user_roles: {
      create: ({ data }: { data: Row }) => {
        store.user_roles.push(data);
        return Promise.resolve(data);
      },
    },
  } as object as Prisma.TransactionClient;
  const signup = signupTransaction(tx, new PolicySignupFounderIssuer());
  const school = {
    ...scope,
    signupId: '55555555-5555-4555-8555-555555555555',
    rootOrganizationId: scope.schoolId,
    organizationId: scope.schoolId,
  };
  await signup.bindFounder(school, FOUNDER);
  await signup.grantFounder(school, FOUNDER);
  return store;
}

const matches = (row: Row, where: Row, keys: readonly string[]) =>
  keys.every((key) => where[key] === undefined || row[key] === where[key]);

/** The reads the real RolesGuard snapshot makes, answered from the store. */
export function founderReads(store: () => FounderStore) {
  return {
    profiles: {
      findUnique: ({ where }: { where: Row }) =>
        Promise.resolve(
          store().profiles.find((row) => row.id === where.id) ?? null,
        ),
    },
    tenants: {
      findUnique: () =>
        Promise.resolve({
          status: 'active',
          is_active: true,
          subscription_status: 'active',
        }),
    },
    user_roles: {
      findMany: ({ where }: { where: Row }) =>
        Promise.resolve(
          store().user_roles.filter((row) =>
            matches(row, where, ['user_id', 'tenant_id']),
          ),
        ),
    },
    access_grants: {
      findMany: ({ where }: { where: Row }) =>
        Promise.resolve(
          store().access_grants.filter((row) =>
            matches(row, where, ['tenant_id', 'principal_id', 'status']),
          ),
        ),
    },
    access_grant_revocations: { findMany: () => Promise.resolve([]) },
    platform_grant_revocations: { findMany: () => Promise.resolve([]) },
    tenant_security_settings: { findUnique: () => Promise.resolve(null) },
    user_sessions: {
      findMany: () => Promise.resolve([]),
      findFirst: () => Promise.resolve(null),
    },
    public_users: { findFirst: () => Promise.resolve(null) },
    organizations: {
      findFirst: () => Promise.resolve(null),
      findMany: () => Promise.resolve([]),
    },
    schools: { findMany: () => Promise.resolve([]) },
    audit_logs: { create: () => Promise.resolve({}) },
  };
}
