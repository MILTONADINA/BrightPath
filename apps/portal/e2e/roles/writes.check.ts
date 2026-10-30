import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  WRITE_INVOICE_PREFIX, createdId, deletePlacementsSql, deleteWriteInvoiceSql, expect2xx, guardianLinkCountSql, inactiveClassCountSql,
  offboardedStaffCountSql, placementCountSql, softDeletedStudentCountSql, unique, withCleanup,
} from './writes.ts';
import { readFileSync } from 'node:fs';

const UUID = '3f2b8c1e-9a4d-4e57-8b21-0c6d5a7e9f10';
const reply = (status: number, data: unknown) => ({ status, text: JSON.stringify({ success: true, data }) });

describe('createdId accepts only a 2xx answer that carries a UUID', () => {
  it('returns the id of a created record', () => {
    assert.equal(createdId(reply(201, { id: UUID }), 'student'), UUID);
  });
  it('rejects a 400, a 2xx without an id, a non-UUID id and a non-JSON body', () => {
    assert.throws(() => createdId(reply(400, { id: UUID }), 'student'));
    assert.throws(() => createdId(reply(201, {}), 'student'), /not a UUID/);
    assert.throws(() => createdId(reply(201, { id: '../x' }), 'student'), /not a UUID/);
    assert.throws(() => createdId({ status: 201, text: '<html>' }, 'student'), /not a UUID/);
  });
  it('treats 3xx, 4xx and 5xx as failures of expect2xx', () => {
    for (const status of [199, 300, 404, 409, 500]) assert.throws(() => expect2xx(reply(status, null), 'x'), String(status));
    assert.doesNotThrow(() => expect2xx(reply(204, null), 'x'));
  });
});

describe('withCleanup undoes the records, newest first, and surfaces a failed cleanup', () => {
  it('runs every cleanup in reverse order after a passing body', async () => {
    const order: string[] = [];
    await withCleanup(async (defer) => {
      defer('first', async () => { order.push('first'); });
      defer('second', async () => { order.push('second'); });
    });
    assert.deepEqual(order, ['second', 'first']);
  });
  it('still cleans up when the body fails, and rethrows the body failure', async () => {
    const order: string[] = [];
    await assert.rejects(
      withCleanup(async (defer) => {
        defer('created', async () => { order.push('created'); });
        throw new Error('body failed');
      }),
      /body failed/,
    );
    assert.deepEqual(order, ['created']);
  });
  it('fails the test when a cleanup fails, after running the remaining ones', async () => {
    const order: string[] = [];
    await assert.rejects(
      withCleanup(async (defer) => {
        defer('outer', async () => { order.push('outer'); });
        defer('inner', async () => { throw new Error('delete refused'); });
      }),
    );
    assert.deepEqual(order, ['outer']);
  });
  it('makes unique suffixes', () => {
    assert.notEqual(unique(), unique());
  });
});

describe('the cleanup SQL removes only the one record the test created', () => {
  const TENANT = '7a1c2d3e-4b5f-4a6b-8c7d-9e0f1a2b3c4d';
  it('removes the placement rows of one student of one tenant', () => {
    assert.equal(
      deletePlacementsSql(UUID, TENANT),
      `delete from enrollment_history where tenant_id = '${TENANT}' and student_id = '${UUID}' returning id`,
    );
    assert.throws(() => deletePlacementsSql("x'", TENANT), /not a UUID/);
    assert.throws(() => deletePlacementsSql(UUID, ''), /not a UUID/);
  });
  it('removes an invoice only by id, tenant and the test-only number prefix', () => {
    const sql = deleteWriteInvoiceSql(UUID, TENANT);
    assert.equal(sql, `delete from invoices where id = '${UUID}' and tenant_id = '${TENANT}' and invoice_number like '${WRITE_INVOICE_PREFIX}%' returning id`);
    assert.doesNotMatch(WRITE_INVOICE_PREFIX, /^E2E-INV-[AB]-/, 'the prefix cannot match a seeded invoice number');
    assert.throws(() => deleteWriteInvoiceSql("x'", TENANT), /not a UUID/);
  });
});

describe('the enrollment write test proves a placement was written', () => {
  const TENANT = '7a1c2d3e-4b5f-4a6b-8c7d-9e0f1a2b3c4d';
  const spec = readFileSync(new URL('./writes.spec.ts', import.meta.url), 'utf8');
  it('counts the placement rows of one student of one tenant', () => {
    assert.equal(
      placementCountSql(UUID, TENANT),
      `select count(*) from enrollment_history where tenant_id = '${TENANT}' and student_id = '${UUID}'`,
    );
    assert.throws(() => placementCountSql("x'", TENANT), /not a UUID/);
  });
  it('requires exactly one placement inside the test body, after the 201', () => {
    assert.match(spec, /toBe\(201\);\s*\/\/[^\n]*\n\s*expect\(sql\(getLocal\(\), placementCountSql\(studentId, tenant\(\)\.id\)\)\[0\]\?\.\[0\], 'placement rows written by the 201'\)\.toBe\('1'\)/);
  });
  it('creates and deletes guardians as the tenant-wide seeder, never as the school-scoped admin', () => {
    assert.doesNotMatch(spec, /call\(api, admin, 'POST', '\/guardians',/);
    assert.doesNotMatch(spec, /removeOk\(admin, `\/guardians\/\$\{guardianId\}`/);
    assert.equal(spec.match(/call\(api, seeder, 'POST', '\/guardians', guardianBody\(\)\)/g)?.length, 2);
    assert.equal(spec.match(/removeOk\(seeder, `\/guardians\/\$\{guardianId\}`/g)?.length, 2);
  });
  it('does not accept a missing Auth user as a successful deletion', () => {
    assert.doesNotMatch(spec, /\[200, 404\]/);
    assert.match(spec, /expect\(removed\.status, 'delete Auth user'\)\.toBe\(200\)/);
  });
  it('makes no cleanup claim the API does not keep', () => {
    assert.doesNotMatch(spec, /then the records are cleaned up again/);
    assert.doesNotMatch(spec, /write paths succeed with a valid body and are cleaned up/);
    assert.doesNotMatch(spec, /DELETE \/classes\/:id removes it/);
    assert.doesNotMatch(spec, /DELETE \/staff\/:id plus the Auth user clean it up/);
  });
});

describe('DELETE and link tests read the resulting state back instead of trusting a 2xx', () => {
  const TENANT = '7a1c2d3e-4b5f-4a6b-8c7d-9e0f1a2b3c4d';
  const OTHER = '5b6c7d8e-9f0a-4b1c-8d2e-3f4a5b6c7d8e';
  const spec = readFileSync(new URL('./writes.spec.ts', import.meta.url), 'utf8');
  it('counts the soft-delete, deactivation and offboarding stamps of one record of one tenant', () => {
    assert.equal(softDeletedStudentCountSql(UUID, TENANT), `select count(*) from students where id = '${UUID}' and tenant_id = '${TENANT}' and deleted_at is not null`);
    assert.equal(inactiveClassCountSql(UUID, TENANT), `select count(*) from classes where id = '${UUID}' and tenant_id = '${TENANT}' and is_active = false`);
    assert.equal(
      offboardedStaffCountSql(UUID, TENANT),
      `select count(*) from staff where id = '${UUID}' and tenant_id = '${TENANT}' and deleted_at is not null and employment_status = 'terminated'`,
    );
    for (const build of [softDeletedStudentCountSql, inactiveClassCountSql, offboardedStaffCountSql]) {
      assert.throws(() => build("x'", TENANT), /not a UUID/);
      assert.throws(() => build(UUID, ''), /not a UUID/);
    }
  });
  it('counts the links between one student and one guardian of one tenant', () => {
    assert.equal(
      guardianLinkCountSql(UUID, OTHER, TENANT),
      `select count(*) from student_guardians where student_id = '${UUID}' and guardian_id = '${OTHER}' and tenant_id = '${TENANT}'`,
    );
    assert.throws(() => guardianLinkCountSql(UUID, "x'", TENANT), /not a UUID/);
  });
  it('deletes students, classes and staff only through helpers that read the state back', () => {
    assert.doesNotMatch(spec, /removeOk\((admin|principal), `\/(students|classes)\//, 'a student or class DELETE bypasses its read-back');
    assert.match(spec, /softDeletedStudentCountSql\(id, tenant\(\)\.id\)\), '[^']+'\)\.toBe\('1'\)/);
    assert.match(spec, /inactiveClassCountSql\(id, tenant\(\)\.id\)\), '[^']+'\)\.toBe\('1'\)/);
    assert.match(spec, /await removeOk\(admin, `\/staff\/\$\{staffId\}`, 'delete staff'\);\s*expect\(countOf\(offboardedStaffCountSql\(staffId, tenant\(\)\.id\)\)/);
  });
  it('proves the link exists after the link call and is gone after the unlink, in both link tests', () => {
    assert.equal(spec.match(/expectLinks\(studentId, guardianId, '1',/g)?.length, 2);
    assert.match(spec, /await removeOk\(token, `\/guardians\/link\/\$\{studentId\}\/\$\{guardianId\}`, 'unlink guardian'\);\s*expectLinks\(studentId, guardianId, '0',/);
    assert.equal(spec.match(/defer\('unlink guardian', \(\) => removeLink\(admin, studentId, guardianId\)\)/g)?.length, 2);
  });
});
