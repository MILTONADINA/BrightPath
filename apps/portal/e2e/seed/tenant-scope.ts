import { q, requireUuid } from './sql-literal';

/**
 * SQL builders for the seed's identity rows. Every statement that removes or
 * rewrites a user's rows carries the tenant predicate, and a guard refuses to
 * run at all when the user already has a profile or role row in ANOTHER
 * tenant. Pure string builders, so tenant-scope.check.ts can prove the
 * predicates without a database.
 */
export const E2E_EMAIL_DOMAIN = '@e2e.brightpath.test';

/** Auth users are global, so only the seed's own throw-away domain may be deleted or reset. */
export function assertE2eEmail(email: string): string {
  if (!email.toLowerCase().endsWith(E2E_EMAIL_DOMAIN)) {
    throw new Error(`Refusing to touch an account outside ${E2E_EMAIL_DOMAIN}.`);
  }
  return email;
}

/**
 * Raises when the user has a profile in another tenant, ANY role row whose
 * tenant is not `tenantId` (including a tenant-less row: fail closed), or a
 * staff, student, guardian or public.users row of another tenant. The Auth user
 * is global, so this runs before the seed deletes one.
 */
export function foreignTenantGuardSql(userId: string, tenantId: string, orgId: string | null = null): string {
  const user = q(requireUuid('user id', userId));
  const tenant = q(requireUuid('tenant id', tenantId));
  // An organization written into profiles.school_id / user_roles.organization_id must belong to the tenant.
  const org = orgId === null ? '' : `
      if not exists (select 1 from organizations where id = ${q(requireUuid('organization id', orgId))} and tenant_id = ${tenant}) then
        raise exception 'organization does not belong to this tenant';
      end if;`;
  return `do $guard$ begin${org}
      if exists (select 1 from profiles where id = ${user} and tenant_id is not null and tenant_id <> ${tenant}) then
        raise exception 'profile already belongs to another tenant';
      end if;
      if exists (select 1 from user_roles where user_id = ${user} and tenant_id is distinct from ${tenant}) then
        raise exception 'user has role rows outside this tenant';
      end if;
      if exists (select 1 from staff where user_id = ${user} and tenant_id is distinct from ${tenant})
        or exists (select 1 from students where profile_id = ${user} and tenant_id is distinct from ${tenant})
        or exists (select 1 from guardians where user_id = ${user} and tenant_id is distinct from ${tenant})
        or exists (select 1 from public.users where id = ${user} and tenant_id is distinct from ${tenant}) then
        raise exception 'user has staff, student, guardian or mirror rows outside this tenant';
      end if;
    end $guard$;`;
}

/** This tenant's role rows of the user; rows of any other tenant are never matched. */
export function deleteTenantRolesSql(userId: string, tenantId: string): string {
  return `delete from user_roles where user_id = ${q(requireUuid('user id', userId))} and tenant_id = ${q(requireUuid('tenant id', tenantId))};`;
}

/** Guarded, tenant-scoped removal of a user's bootstrap identity (roles + profile). */
export function releaseIdentitySql(userId: string, tenantId: string): string {
  const user = q(requireUuid('user id', userId));
  const tenant = q(requireUuid('tenant id', tenantId));
  return `begin;
    ${foreignTenantGuardSql(userId, tenantId)}
    ${deleteTenantRolesSql(userId, tenantId)}
    delete from profiles where id = ${user} and (tenant_id = ${tenant} or tenant_id is null);
    commit;`;
}

/** Profile flags for a provisioned staff account, scoped to the tenant. */
export function activateProfileSql(userId: string, tenantId: string): string {
  return `update profiles set must_change_password = false, onboarding_complete = true, status = 'active' where id = ${q(requireUuid('user id', userId))} and tenant_id = ${q(requireUuid('tenant id', tenantId))};`;
}

/** Mirror row of a guardian account in public.users, plus the guardian link, both tenant-scoped. */
export function upsertMirrorUserSql(userId: string, tenantId: string, email: string, lastName: string): string {
  return `insert into public.users (id, tenant_id, email, first_name, last_name)
    values (${q(requireUuid('user id', userId))}, ${q(requireUuid('tenant id', tenantId))}, ${q(email)}, 'Parent', ${q(lastName)}) on conflict (id) do nothing;`;
}

/** What `mirrorUserTenantSql` returns for a row whose tenant_id is NULL. */
export const NULL_TENANT = '<null>';

export function mirrorUserTenantSql(userId: string): string {
  return `select coalesce(tenant_id::text, '${NULL_TENANT}') from public.users where id = ${q(requireUuid('user id', userId))}`;
}

/**
 * Why the public.users mirror row cannot be used for this tenant, or null when
 * it can. `undefined` is no row at all; NULL_TENANT is the marker the query
 * selects for a NULL tenant_id (a bare NULL would print as an empty line that
 * parseRows drops, so the query selects a marker instead). It is a different
 * fault from a row of another tenant.
 */
export function mirrorTenantProblem(mirrorTenant: string | undefined, tenantId: string, key: string): string | null {
  if (mirrorTenant === tenantId) return null;
  if (mirrorTenant === undefined) return `public.users has no row for the ${key} account after the upsert.`;
  if (mirrorTenant === NULL_TENANT) return `public.users has a row for the ${key} account with no tenant_id; refusing to link it.`;
  return `public.users already has a row for the ${key} account in another tenant; refusing to link it.`;
}

export function linkGuardianUserSql(guardianId: string, userId: string, tenantId: string): string {
  return `update guardians set user_id = ${q(requireUuid('user id', userId))} where id = ${q(requireUuid('guardian id', guardianId))} and tenant_id = ${q(requireUuid('tenant id', tenantId))};`;
}
