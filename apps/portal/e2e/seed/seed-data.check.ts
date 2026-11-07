import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { ensureStaffAccount, ensureYear, seedSchool } from './seed-data.ts';
import type { LocalEnv } from './local-env.ts';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const sources = readdirSync(dir)
  .filter((f) => f.endsWith('.ts') && !f.endsWith('.check.ts'))
  .map((f) => ({ f, text: readFileSync(path.join(dir, f), 'utf8') }));

describe('the seed leaves the audit trail alone', () => {
  it('never deletes, updates or truncates security_audit_events', () => {
    for (const { f, text } of sources) {
      assert.doesNotMatch(text, /(delete\s+from|update|truncate(\s+table)?)\s+(public\.)?security_audit_events/i, f);
    }
  });
  it('creates the seed invoice as pending: the overdue checks count only pending, partial or overdue invoices', () => {
    const data = sources.find((s) => s.f === 'seed-data.ts')?.text ?? '';
    assert.match(data, /'\/finance\/invoices',\s*\{[^}]*status: 'pending'/);
  });
  it('sends an Idempotency-Key with POST /staff instead', () => {
    const data = sources.find((s) => s.f === 'seed-data.ts')?.text ?? '';
    assert.match(data, /'\/staff',[\s\S]{0,400}'Idempotency-Key': provisioningKey\(\)/);
  });
});

describe('no id from the database reaches a SQL literal unvalidated', () => {
  it('seed-data reads every id through firstId', () => {
    const data = sources.find((s) => s.f === 'seed-data.ts')?.text ?? '';
    assert.match(data, /const one = .*firstId\(/);
  });
  it('the teacher setup is decided by an explicit flag, not by the truthiness of an id', () => {
    const data = sources.find((s) => s.f === 'seed-data.ts')?.text ?? '';
    assert.doesNotMatch(data, /if \(x\.teacherUserId\)/);
    assert.match(data, /requireUuid\('teacher user id', x\.teacherUserId\)/);
  });
});

describe('ids are validated before any SQL or API call', () => {
  // The env is never reached: each function must throw first.
  const env = {} as LocalEnv;
  const UUID = '3f2b8c1e-9a4d-4e57-8b21-0c6d5a7e9f10';
  const acct = { key: 'A.teacher', role: 'teacher', tenant: 'A', school: 's1', email: 'e2e.teacher.a@e2e.brightpath.test', password: 'x' } as const;
  it('ensureYear and ensureStaffAccount refuse a non-UUID tenant or organization', async () => {
    await assert.rejects(ensureYear(env, "x' or '1'='1", 't'), /not a UUID/);
    await assert.rejects(ensureStaffAccount(env, 't', acct, "x'", UUID, 'n', 'teacher'), /not a UUID/);
    await assert.rejects(ensureStaffAccount(env, 't', acct, UUID, "x'", 'n', 'teacher'), /not a UUID/);
  });
  it('seedSchool refuses non-UUID tenant, organization and year ids', async () => {
    const org = { orgId: UUID, schoolId: UUID };
    const tokens = { admin: 't', seeder: 't' };
    await assert.rejects(seedSchool(env, 'A', 's1', { id: "x'" }, org, UUID, tokens, {}), /not a UUID/);
    await assert.rejects(seedSchool(env, 'A', 's1', { id: UUID }, { orgId: "x'", schoolId: UUID }, UUID, tokens, {}), /not a UUID/);
    await assert.rejects(seedSchool(env, 'A', 's1', { id: UUID }, org, "x'", tokens, {}), /not a UUID/);
  });
  it('POST /staff is preceded by an organization-in-tenant lookup', () => {
    const data = sources.find((s) => s.f === 'seed-data.ts')?.text ?? '';
    assert.ok(data.indexOf('organizationInTenantSql(orgId, tenantId)') < data.indexOf("'/staff',"));
  });
});

describe('what the seed creates is proven to be in the seeded school', () => {
  const data = () => sources.find((s) => s.f === 'seed-data.ts')?.text ?? '';
  it('a new staff row is looked up in the school after POST /staff', () => {
    assert.ok(data().indexOf("'/staff',") < data().indexOf('was provisioned outside the seeded school'));
  });
  it('a class is found by its whole unique key, including the academic year', () => {
    assert.match(data(), /from classes where tenant_id = .* and organization_id = .* and academic_year_id = .* and name = /);
  });
  it('a student found by admission number is checked against the intended account', () => {
    assert.match(data(), /assertStudentProfile\(/);
  });
  it('the invoice is verified after it was created or found', () => {
    assert.match(data(), /assertInvoiceFacts\(sql\(/);
  });
});
