import type { Account, NewAccount, SchoolKey, TenantKey, TenantRefs, TestRole } from './accounts';
import type { LocalEnv } from './local-env';
import { api, dataOf, ensureAuthUser, newPassword, q, requireUuid, signIn, sql, uuidOrNull } from './seed-io';
import { displayNameOf } from './names';
import { deleteTenantRolesSql, foreignTenantGuardSql } from './tenant-scope';

/** Roles written to user_roles per account (bootstrap rows, not an API). */
const ROLE_ROWS: Record<TestRole | 'seeder' | 'seeder2', string[]> = {
  owner: ['owner'],
  seeder: ['admin', 'school_admin'],
  seeder2: ['admin', 'school_admin'],
  admin: ['admin', 'school_admin'],
  principal: ['principal'],
  finance: ['finance'],
  teacher: ['teacher'],
  parent: ['parent'],
  student: ['student'],
};

const FIRST_TENANT_NAME = (t: TenantKey) => `E2E Roles Group ${t}`;

/** Tenant + group root through the real onboarding endpoint. */
export async function ensureTenant(env: LocalEnv, t: TenantKey, owner: Account): Promise<{ id: string; rootOrgId: string }> {
  // The endpoint is subscription-gated once a tenant exists, so a re-run
  // resumes from the stored profile instead of calling it again.
  const known = sql(env, `select p.tenant_id, o.id from profiles p join organizations o on o.tenant_id = p.tenant_id and o.parent_organization_id is null where p.id = ${q(requireUuid('owner user id', owner.userId))} order by o.id limit 1`);
  if (known[0]) return { id: requireUuid('stored tenant id', known[0][0]), rootOrgId: requireUuid('stored root organization id', known[0][1]) };
  const token = await signIn(env, owner.email, owner.password);
  const res = await api(env, token, 'POST', '/organization/initialize', {
    setupType: 'group',
    orgName: FIRST_TENANT_NAME(t),
    slug: `e2e-roles-${t.toLowerCase()}`,
    countryPresetId: 'KE',
    currency: 'KES',
    timezone: 'Africa/Nairobi',
    locale: 'en',
    principalName: displayNameOf('owner', t),
  });
  if (res.status !== 201) throw new Error(`organization/initialize failed for tenant ${t} (HTTP ${res.status}).`);
  const b = res.body as { tenant_id: string; organization_id: string };
  return { id: requireUuid('tenant id from the API', b.tenant_id), rootOrgId: requireUuid('organization id from the API', b.organization_id) };
}

/** Local tenants have no billing relationship; bootstrap an active period. */
export function ensureSubscription(env: LocalEnv, tenantId: string): void {
  const tenant = q(requireUuid('tenant id', tenantId));
  sql(env, `
    insert into tenant_subscription (tenant_id, status, current_period_start, current_period_end)
    select ${tenant}, 'active', now(), now() + interval '365 days'
    where not exists (select 1 from tenant_subscription where tenant_id = ${tenant});
    update tenant_subscription set status = 'active', current_period_end = now() + interval '365 days' where tenant_id = ${tenant};`);
}

/**
 * Two leaf schools under the group root. No API creates schools: bootstrap SQL.
 * Looked up by `schools.code`, the only globally unique code column
 * (`organizations.code` has no unique constraint, so it is never the key), and
 * the match must be this tenant's school under this tenant's root. A re-run
 * finds its own rows; a code owned by another tenant is an error instead of a
 * unique-violation halfway through the seed.
 */
export function ensureSchools(env: LocalEnv, t: TenantKey, tenantId: string, rootOrgId: string) {
  requireUuid('tenant id', tenantId);
  requireUuid('root organization id', rootOrgId);
  const out = {} as Record<SchoolKey, { orgId: string; schoolId: string }>;
  for (const [i, key] of (['s1', 's2'] as SchoolKey[]).entries()) {
    const name = `E2E ${t} School ${i + 1}`;
    const code = `E2E${t}${i + 1}`;
    const existing = sql(env, `select o.id, s.id, o.tenant_id, s.tenant_id, o.parent_organization_id from schools s join organizations o on o.id = s.organization_id where s.code = ${q(code)}`);
    if (existing[0]) {
      const [, , orgTenant, schoolTenant, parent] = existing[0];
      if (orgTenant !== tenantId || schoolTenant !== tenantId || parent !== rootOrgId) {
        throw new Error(`School code ${code} already belongs to another tenant or group root; refusing to reuse it.`);
      }
      out[key] = { orgId: requireUuid('stored school organization id', existing[0][0]), schoolId: requireUuid('stored school id', existing[0][1]) };
      continue;
    }
    // One statement, one result row: no multi-statement output to parse.
    const rows = sql(env, `
      with o as (
        insert into organizations (tenant_id, name, type, parent_organization_id, code)
        values (${q(tenantId)}, ${q(name)}, 'school', ${q(rootOrgId)}, ${q(code)})
        returning id
      ), s as (
        insert into schools (tenant_id, organization_id, name, type, code)
        select ${q(tenantId)}, o.id, ${q(name)}, 'secondary', ${q(code)} from o returning id, organization_id
      )
      select organization_id, id from s;`);
    if (rows.length !== 1) throw new Error(`Could not create school ${name}.`);
    out[key] = { orgId: requireUuid('school organization id', rows[0][0]), schoolId: requireUuid('school id', rows[0][1]) };
  }
  return out;
}

/**
 * Auth user + profile + role rows. `orgId === null` is the only way to write a
 * tenant-wide row. A profile or role row of ANOTHER tenant is an error: the
 * upsert never moves a profile between tenants, and only this tenant's role
 * rows of the user are replaced.
 */
export async function ensureMember(
  env: LocalEnv,
  a: Pick<Account, 'role' | 'email' | 'password'>,
  tenantId: string,
  orgId: string | null,
  fullName: string,
): Promise<string> {
  requireUuid('tenant id', tenantId);
  const org = uuidOrNull('organization id', orgId);
  const userId = requireUuid(`auth user id of ${a.role}`, await ensureAuthUser(env, a.email, a.password));
  sql(env, `
    begin;
    ${foreignTenantGuardSql(userId, tenantId, orgId)}
    insert into profiles (id, tenant_id, school_id, organization_id, full_name, email, status, onboarding_complete, must_change_password)
    values (${q(userId)}, ${q(tenantId)}, ${org}, ${org}, ${q(fullName)}, ${q(a.email)}, 'active', true, false)
    on conflict (id) do update set tenant_id = excluded.tenant_id, school_id = excluded.school_id,
      organization_id = excluded.organization_id, status = 'active', onboarding_complete = true, must_change_password = false;
    ${deleteTenantRolesSql(userId, tenantId)}
    ${ROLE_ROWS[a.role as TestRole | 'seeder' | 'seeder2'].map((r) => `insert into user_roles (user_id, tenant_id, organization_id, role) values (${q(userId)}, ${q(tenantId)}, ${org}, ${q(r)});`).join('\n    ')}
    commit;`);
  return userId;
}

export function emailFor(t: TenantKey, role: string): string {
  return `e2e.${role}.${t.toLowerCase()}@e2e.brightpath.test`;
}

/** No user id yet: bindAccount() adds it once the Auth user exists. */
export function mkAccount(t: TenantKey, role: TestRole | 'seeder' | 'seeder2', school: SchoolKey | null): NewAccount {
  return { key: `${t}.${role}`, role, tenant: t, school, email: emailFor(t, role), password: newPassword() };
}

export type { TenantRefs };
export { dataOf };
