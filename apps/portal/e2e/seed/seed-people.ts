import type { Account, NewAccount, SchoolKey, TenantKey, TenantRefs, TestRole } from './accounts';
import type { LocalEnv } from './local-env';
import { api, dataOf, ensureAuthUser, newPassword, q, requireUuid, signIn, sql, uuidOrNull } from './seed-io';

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

/**
 * Two leaf schools under the group root. No API creates schools: bootstrap SQL.
 * Looked up by the globally unique code (organizations.code / schools.code),
 * not by name, so a re-run finds its own rows and a code owned by another
 * tenant is an error instead of a unique-violation halfway through the seed.
 */
export function ensureSchools(env: LocalEnv, t: TenantKey, tenantId: string, rootOrgId: string) {
  requireUuid('tenant id', tenantId);
  requireUuid('root organization id', rootOrgId);
  const out = {} as Record<SchoolKey, { orgId: string; schoolId: string }>;
  for (const [i, key] of (['s1', 's2'] as SchoolKey[]).entries()) {
    const name = `E2E ${t} School ${i + 1}`;
    const code = `E2E${t}${i + 1}`;
    const existing = sql(env, `select o.id, s.id, o.tenant_id from organizations o join schools s on s.organization_id = o.id where o.code = ${q(code)}`);
    if (existing[0]) {
      if (existing[0][2] !== tenantId) throw new Error(`School code ${code} already belongs to another tenant; refusing to reuse it.`);
      out[key] = { orgId: existing[0][0], schoolId: existing[0][1] };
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
 * tenant-wide row. An existing profile of ANOTHER tenant is an error: the
 * upsert never moves a profile between tenants, and the role rows of a user are
 * only replaced once the tenant matches.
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
  const userId = await ensureAuthUser(env, a.email, a.password);
  sql(env, `
    begin;
    do $guard$ begin
      if exists (select 1 from profiles where id = ${q(userId)} and tenant_id is not null and tenant_id <> ${q(tenantId)}) then
        raise exception 'profile already belongs to another tenant';
      end if;
    end $guard$;
    insert into profiles (id, tenant_id, school_id, organization_id, full_name, email, status, onboarding_complete, must_change_password)
    values (${q(userId)}, ${q(tenantId)}, ${org}, ${org}, ${q(fullName)}, ${q(a.email)}, 'active', true, false)
    on conflict (id) do update set tenant_id = excluded.tenant_id, school_id = excluded.school_id,
      organization_id = excluded.organization_id, status = 'active', onboarding_complete = true, must_change_password = false;
    delete from user_roles where user_id = ${q(userId)};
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
