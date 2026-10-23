import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  activateProfileSql,
  assertE2eEmail,
  deleteTenantRolesSql,
  foreignTenantGuardSql,
  linkGuardianUserSql,
  mirrorTenantProblem,
  mirrorUserTenantSql,
  NULL_TENANT,
  releaseIdentitySql,
} from './tenant-scope.ts';

const USER = '3f2b8c1e-9a4d-4e57-8b21-0c6d5a7e9f10';
const TENANT = '7a1c2d3e-4b5f-4a6b-8c7d-9e0f1a2b3c4d';

describe('identity SQL is tenant scoped', () => {
  it('deletes only this tenant\'s role rows, never by user id alone', () => {
    const sql = deleteTenantRolesSql(USER, TENANT);
    assert.match(sql, new RegExp(`user_id = '${USER}' and tenant_id = '${TENANT}';$`));
  });
  it('releases roles and profile only inside the tenant, after the foreign-tenant guard', () => {
    const sql = releaseIdentitySql(USER, TENANT);
    assert.ok(sql.indexOf('raise exception') < sql.indexOf('delete from user_roles'), 'guard runs before any delete');
    assert.match(sql, new RegExp(`delete from user_roles where user_id = '${USER}' and tenant_id = '${TENANT}'`));
    assert.match(sql, new RegExp(`delete from profiles where id = '${USER}' and \\(tenant_id = '${TENANT}' or tenant_id is null\\)`));
    assert.doesNotMatch(sql, /delete from user_roles where user_id = '[^']+';/);
    assert.match(sql, /^begin;[\s\S]*commit;$/);
  });
  it('the guard refuses a profile OR a role row of another tenant (also a tenant-less role row)', () => {
    const sql = foreignTenantGuardSql(USER, TENANT);
    assert.match(sql, /from profiles where id = .* tenant_id <> /);
    assert.match(sql, /from user_roles where user_id = .* tenant_id is distinct from /);
  });
  it('scopes profile activation and the guardian link to the tenant', () => {
    assert.match(activateProfileSql(USER, TENANT), new RegExp(`and tenant_id = '${TENANT}';$`));
    assert.match(linkGuardianUserSql(USER, USER, TENANT), new RegExp(`and tenant_id = '${TENANT}';$`));
  });
  it('rejects a non-UUID id before it can reach a SQL literal', () => {
    assert.throws(() => releaseIdentitySql("x'; drop table profiles; --", TENANT), /not a UUID/);
    assert.throws(() => deleteTenantRolesSql(USER, ''), /not a UUID/);
  });
});

describe('only the seed\'s own accounts may be reset or deleted', () => {
  it('accepts the e2e domain and refuses any other email', () => {
    assert.equal(assertE2eEmail('e2e.teacher.a@e2e.brightpath.test'), 'e2e.teacher.a@e2e.brightpath.test');
    assert.throws(() => assertE2eEmail('admin@school.example'), /Refusing/);
    assert.throws(() => assertE2eEmail('x@e2e.brightpath.test.evil.com'), /Refusing/);
  });
});

describe('the foreign-tenant guard covers every table a global Auth delete would orphan', () => {
  it('refuses staff, student, guardian and public.users rows of another tenant', () => {
    const sql = foreignTenantGuardSql(USER, TENANT);
    assert.match(sql, /from staff where user_id = .* tenant_id is distinct from/);
    assert.match(sql, /from students where profile_id = .* tenant_id is distinct from/);
    assert.match(sql, /from guardians where user_id = .* tenant_id is distinct from/);
    assert.match(sql, /from public\.users where id = .* tenant_id is distinct from/);
    assert.ok(releaseIdentitySql(USER, TENANT).indexOf('user has staff, student') < releaseIdentitySql(USER, TENANT).indexOf('delete from user_roles'));
  });
});

describe('mirror row problems name the real fault', () => {
  it('distinguishes a NULL tenant_id, a missing row and another tenant', () => {
    assert.equal(mirrorTenantProblem(TENANT, TENANT, 'A.parent'), null);
    assert.match(mirrorTenantProblem(NULL_TENANT, TENANT, 'A.parent') ?? '', /no tenant_id/);
    assert.doesNotMatch(mirrorTenantProblem(NULL_TENANT, TENANT, 'A.parent') ?? '', /another tenant/);
    assert.match(mirrorTenantProblem(undefined, TENANT, 'A.parent') ?? '', /no row/);
    assert.match(mirrorTenantProblem(USER, TENANT, 'A.parent') ?? '', /another tenant/);
  });
});

describe('the mirror-row query never yields an empty line for a NULL tenant', () => {
  it('coalesces tenant_id to the marker', () => {
    assert.match(mirrorUserTenantSql(USER), new RegExp(`coalesce\\(tenant_id::text, '${NULL_TENANT}'\\)`));
  });
});

describe('the foreign-tenant guard can also pin the organization to the tenant', () => {
  const ORG = '9b8a7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';
  it('raises when the organization is not one of the tenant, before anything is written', () => {
    const sql = foreignTenantGuardSql(USER, TENANT, ORG);
    assert.match(sql, new RegExp(`not exists \\(select 1 from organizations where id = '${ORG}' and tenant_id = '${TENANT}'\\)`));
    assert.match(sql, /organization does not belong to this tenant/);
  });
  it('adds no organization clause for a tenant-wide row, and rejects a non-UUID organization', () => {
    assert.doesNotMatch(foreignTenantGuardSql(USER, TENANT, null), /from organizations/);
    assert.doesNotMatch(foreignTenantGuardSql(USER, TENANT), /from organizations/);
    assert.throws(() => foreignTenantGuardSql(USER, TENANT, "x'; --"), /not a UUID/);
  });
});
