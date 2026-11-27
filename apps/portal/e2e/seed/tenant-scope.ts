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

/**
 * Raises when the user is staffed, roled, profiled, a student account or a
 * guardian of a student in ANOTHER school of the tenant, or when its role or profile rows are not bound to THIS school
 * (`is distinct from`, so a NULL, tenant-wide organization is refused too: only a school-bound account may be released
 * as a school's stale account). The tenant guard alone lets an account that belongs to school 2 be
 * deleted as "stale" by the seed of school 1.
 */
export function foreignSchoolGuardSql(userId: string, tenantId: string, orgId: string): string {
  const user = q(requireUuid('user id', userId));
  const tenant = q(requireUuid('tenant id', tenantId));
  const org = q(requireUuid('organization id', orgId));
  return `do $school$ begin
      if exists (select 1 from staff where user_id = ${user} and tenant_id = ${tenant} and organization_id is distinct from ${org})
        or exists (select 1 from user_roles where user_id = ${user} and tenant_id = ${tenant} and organization_id is distinct from ${org})
        or exists (select 1 from profiles where id = ${user} and tenant_id = ${tenant} and (organization_id is distinct from ${org} or school_id is distinct from ${org}))
        or exists (select 1 from students where profile_id = ${user} and tenant_id = ${tenant} and organization_id is distinct from ${org})
        or exists (select 1 from guardians g join student_guardians sg on sg.guardian_id = g.id and sg.tenant_id = g.tenant_id join students s on s.id = sg.student_id and s.tenant_id = sg.tenant_id where g.user_id = ${user} and g.tenant_id = ${tenant} and s.organization_id is distinct from ${org}) then
        raise exception 'user belongs to another school of this tenant';
      end if;
    end $school$;`;
}

/**
 * This tenant's public.users mirror row of the user. The Auth user is deleted
 * and later created again under a new id with the same email, and a mirror row
 * left under the old id would raise a unique-email violation on that re-provision.
 * A mirror row of another tenant is never matched (the guard above refuses it).
 */
export function deleteTenantMirrorSql(userId: string, tenantId: string): string {
  return `delete from public.users where id = ${q(requireUuid('user id', userId))} and tenant_id = ${q(requireUuid('tenant id', tenantId))};`;
}

/**
 * Guarded, tenant- and school-scoped removal of a user's bootstrap identity (roles + profile).
 * The mirror row goes BEFORE the profile: staff.user_id cascades from public.users, while
 * staff.profile_id references profiles with ON DELETE NO ACTION and a soft-deleted staff row
 * still holds it, so deleting the profile first would abort the transaction.
 */
export function releaseIdentitySql(userId: string, tenantId: string, orgId: string): string {
  const user = q(requireUuid('user id', userId));
  const tenant = q(requireUuid('tenant id', tenantId));
  return `begin;
    ${foreignTenantGuardSql(userId, tenantId, orgId)}
    ${foreignSchoolGuardSql(userId, tenantId, orgId)}
    ${deleteTenantRolesSql(userId, tenantId)}
    ${deleteTenantMirrorSql(userId, tenantId)}
    delete from profiles where id = ${user} and (tenant_id = ${tenant} or tenant_id is null);
    commit;`;
}

/**
 * The whole bootstrap of one seed account as one transaction: guard, profile, the public.users
 * mirror row and the role rows. The mirror row is what `invoices.created_by` (and other
 * created_by / teacher_id foreign keys) reference, so an admin or seeder without one fails
 * its first POST /finance/invoices with a foreign-key violation. A row that holds the email
 * under ANOTHER id is refused by name instead of as a bare unique violation.
 */
export function memberBootstrapSql(
  userId: string, tenantId: string, orgId: string | null, fullName: string, email: string, roles: readonly string[], role: string,
): string {
  const user = q(requireUuid('user id', userId));
  const tenant = q(requireUuid('tenant id', tenantId));
  const org = orgId === null ? 'null' : q(requireUuid('organization id', orgId));
  if (roles.length === 0) throw new Error('A seed account needs at least one role row.');
  return `begin;
    ${foreignTenantGuardSql(userId, tenantId, orgId)}
    do $mirror$ begin
      if exists (select 1 from public.users where lower(email) = lower(${q(assertE2eEmail(email))}) and id <> ${user}) then
        raise exception 'public.users already holds this email under another id';
      end if;
    end $mirror$;
    ${upsertProfileSql(userId, tenantId, orgId, fullName, email)}
    ${upsertMirrorUserSql(userId, tenantId, email, role, 'E2E')}
    ${deleteTenantRolesSql(userId, tenantId)}
    ${roles.map((r) => `insert into user_roles (user_id, tenant_id, organization_id, role) values (${user}, ${tenant}, ${org}, ${q(r)});`).join('\n    ')}
    commit;`;
}

/** Profile flags for a provisioned staff account, scoped to the tenant. */
export function activateProfileSql(userId: string, tenantId: string): string {
  return `update profiles set must_change_password = false, onboarding_complete = true, status = 'active' where id = ${q(requireUuid('user id', userId))} and tenant_id = ${q(requireUuid('tenant id', tenantId))};`;
}

/**
 * Mirror row of a guardian account in public.users, tenant-scoped. A re-run
 * refreshes the row it owns (same id, same tenant) and never touches a row of
 * another tenant. A row with the same email but ANOTHER id is a different fault:
 * see staleMirrorEmailSql.
 */
export function upsertMirrorUserSql(userId: string, tenantId: string, email: string, lastName: string, firstName = 'Parent'): string {
  return `insert into public.users (id, tenant_id, email, first_name, last_name)
    values (${q(requireUuid('user id', userId))}, ${q(requireUuid('tenant id', tenantId))}, ${q(email)}, ${q(firstName)}, ${q(lastName)})
    on conflict (id) do update set email = excluded.email, last_name = excluded.last_name
    where public.users.tenant_id = excluded.tenant_id;`;
}

/** Ids of public.users rows that hold this email under ANOTHER id: they would raise a unique violation on the upsert. */
export function staleMirrorEmailSql(userId: string, email: string): string {
  return `select id from public.users where lower(email) = lower(${q(assertE2eEmail(email))}) and id <> ${q(requireUuid('user id', userId))}`;
}

/** The organization, only when it belongs to the tenant (one row or none). */
export function organizationInTenantSql(orgId: string, tenantId: string): string {
  return `select id from organizations where id = ${q(requireUuid('organization id', orgId))} and tenant_id = ${q(requireUuid('tenant id', tenantId))}`;
}

/**
 * Bootstrap profile of a seed account. A re-run refreshes name and email too.
 * The conflict branch only rewrites a tenant-less row or one of this tenant, so
 * it never moves a profile of another tenant even if the guard before it is skipped.
 */
export function upsertProfileSql(userId: string, tenantId: string, orgId: string | null, fullName: string, email: string): string {
  const org = orgId === null ? 'null' : q(requireUuid('organization id', orgId));
  return `insert into profiles (id, tenant_id, school_id, organization_id, full_name, email, status, onboarding_complete, must_change_password)
    values (${q(requireUuid('user id', userId))}, ${q(requireUuid('tenant id', tenantId))}, ${org}, ${org}, ${q(fullName)}, ${q(assertE2eEmail(email))}, 'active', true, false)
    on conflict (id) do update set tenant_id = excluded.tenant_id, school_id = excluded.school_id,
      organization_id = excluded.organization_id, full_name = excluded.full_name, email = excluded.email,
      status = 'active', onboarding_complete = true, must_change_password = false
    where profiles.tenant_id is null or profiles.tenant_id = excluded.tenant_id;`;
}

/**
 * The backend canary's profile: tenant-less and suspended. The conflict branch
 * only rewrites a row that is itself tenant-less, so a clash with a real
 * profile never clears that profile's tenant.
 */
export function upsertCanaryProfileSql(userId: string, email: string): string {
  return `insert into profiles (id, tenant_id, full_name, email, status, onboarding_complete)
    values (${q(requireUuid('user id', userId))}, null, 'E2E canary', ${q(assertE2eEmail(email))}, 'suspended', true)
    on conflict (id) do update set status = 'suspended' where profiles.tenant_id is null;`;
}

/** Removes the canary profile only while it is still the tenant-less suspended row the canary wrote. */
export function deleteCanaryProfileSql(userId: string): string {
  return `delete from profiles where id = ${q(requireUuid('user id', userId))} and tenant_id is null and status = 'suspended';`;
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
  return `update guardians set user_id = ${q(requireUuid('user id', userId))} where id = ${q(requireUuid('guardian id', guardianId))} and tenant_id = ${q(requireUuid('tenant id', tenantId))} and (user_id is null or user_id = ${q(requireUuid('user id', userId))}) returning id;`;
}
