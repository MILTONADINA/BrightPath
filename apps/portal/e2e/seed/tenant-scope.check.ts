import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  activateProfileSql,
  assertE2eEmail,
  deleteCanaryProfileSql,
  organizationInTenantSql,
  staleMirrorEmailSql,
  upsertCanaryProfileSql,
  upsertMirrorUserSql,
  upsertProfileSql,
  deleteTenantMirrorSql,
  deleteTenantRolesSql,
  foreignSchoolGuardSql,
  foreignTenantGuardSql,
  linkGuardianUserSql,
  memberBootstrapSql,
  mirrorTenantProblem,
  mirrorUserTenantSql,
  NULL_TENANT,
  releaseIdentitySql,
} from './tenant-scope.ts';

const USER = '3f2b8c1e-9a4d-4e57-8b21-0c6d5a7e9f10';
const TENANT = '7a1c2d3e-4b5f-4a6b-8c7d-9e0f1a2b3c4d';
const SCHOOL = '9b8a7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';

describe('identity SQL is tenant scoped', () => {
  it('deletes only this tenant\'s role rows, never by user id alone', () => {
    const sql = deleteTenantRolesSql(USER, TENANT);
    assert.match(sql, new RegExp(`user_id = '${USER}' and tenant_id = '${TENANT}';$`));
  });
  it('releases roles and profile only inside the tenant, after the foreign-tenant guard', () => {
    const sql = releaseIdentitySql(USER, TENANT, SCHOOL);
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
    assert.match(linkGuardianUserSql(USER, USER, TENANT), new RegExp(`and tenant_id = '${TENANT}' and \\(user_id is null or user_id = '${USER}'\\) returning id;$`));
  });
  it('rejects a non-UUID id before it can reach a SQL literal', () => {
    assert.throws(() => releaseIdentitySql("x'; drop table profiles; --", TENANT, SCHOOL), /not a UUID/);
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
    assert.ok(releaseIdentitySql(USER, TENANT, SCHOOL).indexOf('user has staff, student') < releaseIdentitySql(USER, TENANT, SCHOOL).indexOf('delete from user_roles'));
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

const EMAIL = 'e2e.canary.ab12@e2e.brightpath.test';

describe('the canary profile never touches a real profile', () => {
  it('rewrites a conflicting row only while it is tenant-less', () => {
    const sql = upsertCanaryProfileSql(USER, EMAIL);
    assert.match(sql, /on conflict \(id\) do update set status = 'suspended' where profiles\.tenant_id is null;$/);
    assert.doesNotMatch(sql, /set [^;]*tenant_id =/);
  });
  it('deletes only the tenant-less suspended row of that id', () => {
    assert.match(deleteCanaryProfileSql(USER), new RegExp(`where id = '${USER}' and tenant_id is null and status = 'suspended';$`));
  });
  it('rejects a non-UUID id and a non-e2e email', () => {
    assert.throws(() => deleteCanaryProfileSql("x'; --"), /not a UUID/);
    assert.throws(() => upsertCanaryProfileSql(USER, 'a@school.example'), /Refusing/);
  });
});

describe('re-running the seed refreshes the rows it owns', () => {
  it('the profile upsert refreshes full_name and email', () => {
    const sql = upsertProfileSql(USER, TENANT, null, 'New Name', EMAIL);
    assert.match(sql, /do update set[\s\S]*full_name = excluded\.full_name, email = excluded\.email/);
  });
  it('the profile upsert never rewrites a profile of another tenant', () => {
    const sql = upsertProfileSql(USER, TENANT, null, 'New Name', EMAIL);
    assert.match(sql, /must_change_password = false\s+where profiles\.tenant_id is null or profiles\.tenant_id = excluded\.tenant_id;$/);
  });
  it('the mirror upsert updates only a row of the same tenant', () => {
    const sql = upsertMirrorUserSql(USER, TENANT, EMAIL, 'E2EA');
    assert.doesNotMatch(sql, /do nothing/);
    assert.match(sql, /on conflict \(id\) do update set email = excluded\.email[\s\S]*where public\.users\.tenant_id = excluded\.tenant_id;$/);
  });
  it('finds a mirror row that holds the email under another id', () => {
    assert.match(staleMirrorEmailSql(USER, EMAIL), new RegExp(`from public\\.users where lower\\(email\\) = lower\\('${EMAIL}'\\) and id <> '${USER}'$`));
  });
});

describe('an organization is looked up inside its tenant', () => {
  it('selects the organization by id AND tenant', () => {
    const ORG = '9b8a7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';
    assert.match(organizationInTenantSql(ORG, TENANT), new RegExp(`where id = '${ORG}' and tenant_id = '${TENANT}'$`));
    assert.throws(() => organizationInTenantSql("x'", TENANT), /not a UUID/);
  });
});

describe('releasing an identity is bound to the school as well as the tenant', () => {
  it('refuses a staff, role or profile row of another school of the same tenant, before any delete', () => {
    const sql = releaseIdentitySql(USER, TENANT, SCHOOL);
    assert.match(sql, new RegExp(`from staff where user_id = '${USER}' and tenant_id = '${TENANT}' and organization_id is distinct from '${SCHOOL}'`));
    assert.match(sql, new RegExp(`from user_roles where user_id = '${USER}' and tenant_id = '${TENANT}' and organization_id is distinct from '${SCHOOL}'`));
    assert.match(sql, new RegExp(`from profiles where id = '${USER}' and tenant_id = '${TENANT}' and \\(organization_id is distinct from '${SCHOOL}'`));
    assert.match(sql, /user belongs to another school of this tenant/);
    assert.ok(sql.indexOf('another school of this tenant') < sql.indexOf('delete from user_roles'));
  });
  it('rejects a non-UUID school', () => {
    assert.throws(() => releaseIdentitySql(USER, TENANT, ''), /not a UUID/);
  });
});

describe('release covers the school guard and the public.users mirror row', () => {
  it('the school guard refuses a student account or a guardian of another school', () => {
    const sql = foreignSchoolGuardSql(USER, TENANT, SCHOOL);
    assert.match(sql, new RegExp(`from students where profile_id = '${USER}' and tenant_id = '${TENANT}' and organization_id is distinct from '${SCHOOL}'`));
    assert.match(sql, new RegExp(`where g\\.user_id = '${USER}' and g\\.tenant_id = '${TENANT}' and s\\.organization_id is distinct from '${SCHOOL}'`));
  });
  it('deletes only this tenant\'s mirror row, after the guard, in the same transaction', () => {
    assert.match(deleteTenantMirrorSql(USER, TENANT), new RegExp(`^delete from public\\.users where id = '${USER}' and tenant_id = '${TENANT}';$`));
    const sql = releaseIdentitySql(USER, TENANT, SCHOOL);
    assert.ok(sql.indexOf('raise exception') < sql.indexOf('delete from public.users'), 'guard runs before the mirror delete');
    assert.ok(sql.indexOf('delete from public.users') < sql.indexOf('commit;'), 'mirror delete is inside the transaction');
    assert.ok(sql.indexOf('delete from public.users') < sql.indexOf('delete from profiles'), 'mirror (cascades staff) goes before the profile that staff.profile_id references');
    assert.throws(() => deleteTenantMirrorSql(USER, ''), /not a UUID/);
  });
});

describe('every seed account has a public.users mirror row (invoices.created_by references it)', () => {
  const EMAIL = 'e2e.admin.a@e2e.brightpath.test';
  const sql = memberBootstrapSql(USER, TENANT, SCHOOL, 'E2E Admin', EMAIL, ['admin', 'school_admin'], 'admin');
  it('upserts the mirror row inside the transaction, after the guard and before the role rows', () => {
    assert.match(sql, new RegExp(`insert into public\\.users \\(id, tenant_id, email, first_name, last_name\\)\\s+values \\('${USER}', '${TENANT}', '${EMAIL}', 'E2E', 'admin'\\)`));
    assert.ok(sql.indexOf('raise exception') < sql.indexOf('insert into public.users'), 'guard first');
    assert.ok(sql.indexOf('insert into public.users') < sql.indexOf('insert into user_roles'), 'mirror before the roles');
    assert.ok(sql.indexOf('insert into user_roles') < sql.indexOf('commit;'), 'roles inside the transaction');
    assert.match(sql, /^begin;/);
  });
  it('writes one role row per role and only for this tenant', () => {
    assert.equal(sql.match(/insert into user_roles/g)?.length, 2);
    assert.match(sql, new RegExp(`values \\('${USER}', '${TENANT}', '${SCHOOL}', 'school_admin'\\);`));
  });
  it('names a mirror row that holds the email under another id', () => {
    assert.match(sql, /public\.users already holds this email under another id/);
    assert.match(sql, new RegExp(`lower\\(email\\) = lower\\('${EMAIL}'\\) and id <> '${USER}'`));
  });
  it('writes a tenant-wide account with a NULL organization, and rejects bad input', () => {
    assert.match(memberBootstrapSql(USER, TENANT, null, 'E2E Owner', EMAIL, ['owner'], 'owner'), /'owner'\);\s+commit;/);
    assert.throws(() => memberBootstrapSql(USER, TENANT, "x'", 'n', EMAIL, ['owner'], 'owner'), /not a UUID/);
    assert.throws(() => memberBootstrapSql(USER, TENANT, null, 'n', 'a@evil.test', ['owner'], 'owner'), /outside/);
    assert.throws(() => memberBootstrapSql(USER, TENANT, null, 'n', EMAIL, [], 'owner'), /at least one role/);
  });
  it('is what ensureMember runs', () => {
    const people = readFileSync(new URL('./seed-people.ts', import.meta.url), 'utf8');
    assert.match(people, /sql\(env, memberBootstrapSql\(/);
  });
});

describe('the school guard treats a NULL (tenant-wide) organization as another school', () => {
  const sql = foreignSchoolGuardSql(USER, TENANT, SCHOOL);
  it('compares role rows with is distinct from', () => {
    assert.match(sql, new RegExp(`from user_roles where user_id = '${USER}' and tenant_id = '${TENANT}' and organization_id is distinct from '${SCHOOL}'`));
    assert.doesNotMatch(sql, /organization_id is not null and organization_id <>/);
  });
  it('compares both school columns of the tenant\'s profile', () => {
    assert.match(sql, new RegExp(`from profiles where id = '${USER}' and tenant_id = '${TENANT}' and \\(organization_id is distinct from '${SCHOOL}' or school_id is distinct from '${SCHOOL}'\\)`));
  });
});
