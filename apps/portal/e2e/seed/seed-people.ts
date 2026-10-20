import type { Account, SchoolKey, TenantKey, TenantRefs, TestRole } from './accounts';
import type { LocalEnv } from './local-env';
import { api, dataOf, ensureAuthUser, newPassword, q, signIn, sql } from './seed-io';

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
  const known = sql(env, `select p.tenant_id, o.id from profiles p join organizations o on o.tenant_id = p.tenant_id and o.parent_organization_id is null where p.id = ${q(owner.userId)}`);
  if (known[0]) return { id: known[0][0], rootOrgId: known[0][1] };
  const token = await signIn(env, owner.email, owner.password);
  const res = await api(env, token, 'POST', '/organization/initialize', {
    setupType: 'group',
    orgName: FIRST_TENANT_NAME(t),
    slug: `e2e-roles-${t.toLowerCase()}`,
    countryPresetId: 'KE',
    currency: 'KES',
    timezone: 'Africa/Nairobi',
    locale: 'en',
    principalName: `E2E Owner ${t}`,
  });
  if (res.status !== 201) throw new Error(`organization/initialize failed for tenant ${t} (HTTP ${res.status}).`);
  const b = res.body as { tenant_id: string; organization_id: string };
  return { id: b.tenant_id, rootOrgId: b.organization_id };
}

/** Local tenants have no billing relationship; bootstrap an active period. */
export function ensureSubscription(env: LocalEnv, tenantId: string): void {
  sql(env, `
    insert into tenant_subscription (tenant_id, status, current_period_start, current_period_end)
    select ${q(tenantId)}, 'active', now(), now() + interval '365 days'
    where not exists (select 1 from tenant_subscription where tenant_id = ${q(tenantId)});
    update tenant_subscription set status = 'active', current_period_end = now() + interval '365 days' where tenant_id = ${q(tenantId)};`);
}

/** Two leaf schools under the group root. No API creates schools: bootstrap SQL. */
export function ensureSchools(env: LocalEnv, t: TenantKey, tenantId: string, rootOrgId: string) {
  const out = {} as Record<SchoolKey, { orgId: string; schoolId: string }>;
  for (const [i, key] of (['s1', 's2'] as SchoolKey[]).entries()) {
    const name = `E2E ${t} School ${i + 1}`;
    const existing = sql(env, `select o.id, s.id from organizations o join schools s on s.organization_id = o.id where o.tenant_id = ${q(tenantId)} and o.name = ${q(name)}`);
    if (existing[0]) {
      out[key] = { orgId: existing[0][0], schoolId: existing[0][1] };
      continue;
    }
    const rows = sql(env, `
      begin;
      with o as (
        insert into organizations (tenant_id, name, type, parent_organization_id, code)
        values (${q(tenantId)}, ${q(name)}, 'school', ${q(rootOrgId)}, ${q(`E2E${t}${i + 1}`)})
        returning id
      ), s as (
        insert into schools (tenant_id, organization_id, name, type, code)
        select ${q(tenantId)}, o.id, ${q(name)}, 'secondary', ${q(`E2E${t}${i + 1}`)} from o returning id, organization_id
      )
      select organization_id, id from s;
      commit;`);
    const row = rows.find((r) => r.length === 2 && /^[0-9a-f-]{36}$/.test(r[0]));
    if (!row) throw new Error(`Could not create school ${name}.`);
    out[key] = { orgId: row[0], schoolId: row[1] };
  }
  return out;
}

export async function ensureMember(
  env: LocalEnv,
  a: Pick<Account, 'role' | 'email' | 'password'>,
  tenantId: string,
  orgId: string | null,
  fullName: string,
): Promise<string> {
  const userId = await ensureAuthUser(env, a.email, a.password);
  sql(env, `
    begin;
    insert into profiles (id, tenant_id, school_id, organization_id, full_name, email, status, onboarding_complete, must_change_password)
    values (${q(userId)}, ${q(tenantId)}, ${orgId ? q(orgId) : 'null'}, ${orgId ? q(orgId) : 'null'}, ${q(fullName)}, ${q(a.email)}, 'active', true, false)
    on conflict (id) do update set tenant_id = excluded.tenant_id, school_id = excluded.school_id,
      organization_id = excluded.organization_id, status = 'active', onboarding_complete = true, must_change_password = false;
    delete from user_roles where user_id = ${q(userId)};
    ${ROLE_ROWS[a.role as TestRole | 'seeder' | 'seeder2'].map((r) => `insert into user_roles (user_id, tenant_id, organization_id, role) values (${q(userId)}, ${q(tenantId)}, ${orgId ? q(orgId) : 'null'}, ${q(r)});`).join('\n    ')}
    commit;`);
  return userId;
}

export function emailFor(t: TenantKey, role: string): string {
  return `e2e.${role}.${t.toLowerCase()}@e2e.brightpath.test`;
}

export function mkAccount(t: TenantKey, role: TestRole | 'seeder' | 'seeder2', school: SchoolKey | null, userId = ''): Account {
  return { key: `${t}.${role}`, role, tenant: t, school, email: emailFor(t, role), password: newPassword(), userId };
}

export type { TenantRefs };
export { dataOf };
