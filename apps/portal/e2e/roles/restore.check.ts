import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readSessionSettingsSql, readTamperColumnSql, restoreSessionSettingsSql, restoreTamperColumnSql, withUndo } from './restore.ts';

const TENANT = '7a1c2d3e-4b5f-4a6b-8c7d-9e0f1a2b3c4d';

describe('the session-settings write is undone', () => {
  it('reads and restores only this tenant\'s session_settings row', () => {
    assert.match(readSessionSettingsSql(TENANT), new RegExp(`tenant_id = '${TENANT}' and setting_category = 'session_settings'$`));
    assert.match(restoreSessionSettingsSql(TENANT, '{"idle_timeout_minutes": 30}'), new RegExp(`^update tenant_settings set settings = '\\{"idle_timeout_minutes": 30\\}'::jsonb where tenant_id = '${TENANT}' and setting_category = 'session_settings';$`));
  });
  it('deletes the row when there was none, and quotes the stored JSON', () => {
    assert.match(restoreSessionSettingsSql(TENANT, undefined), /^delete from tenant_settings where tenant_id = /);
    assert.match(restoreSessionSettingsSql(TENANT, `{"k":"o'brien"}`), /o''brien/);
  });
  it('rejects a non-UUID tenant', () => {
    assert.throws(() => readSessionSettingsSql("x'; --"), /not a UUID/);
    assert.throws(() => restoreSessionSettingsSql('', undefined), /not a UUID/);
  });
});

describe('the undo runs after the call, whatever the answer was', () => {
  it('runs it after a call that returned, and passes the result through', async () => {
    const order: string[] = [];
    const result = await withUndo(() => order.push('undo'), async () => { order.push('call'); return 7; });
    assert.equal(result, 7);
    assert.deepEqual(order, ['call', 'undo']);
  });
  it('runs it after a call that threw, and rethrows', async () => {
    let undone = 0;
    await assert.rejects(withUndo(() => { undone += 1; }, async () => { throw new Error('boom'); }), /boom/);
    assert.equal(undone, 1);
  });
  it("keeps the call's own failure when the undo throws too", async () => {
    await assert.rejects(withUndo(() => { throw new Error('undo broke'); }, async () => { throw new Error('assertion failed'); }), /assertion failed/);
  });
  it('reports a failing undo after a call that succeeded', async () => {
    await assert.rejects(withUndo(() => { throw new Error('undo broke'); }, async () => 1), /undo broke/);
  });
  it('accepts an endpoint with nothing to undo', async () => {
    assert.equal(await withUndo(undefined, async () => 'ok'), 'ok');
  });
  it('is what the suite runs every matrix endpoint through', () => {
    const suite = readFileSync(fileURLToPath(new URL('./suite.ts', import.meta.url)), 'utf8');
    assert.match(suite, /withUndo\(ep\.restore\?\.\(\), \(\) => call\(/);
  });
});

describe('the cross-scope PATCH marker is put back', () => {
  const ID = '3f2b8c1e-9a4d-4e57-8b21-0c6d5a7e9f10';
  it('reads and restores one column of one tenant record, only while it holds the marker', () => {
    assert.match(readTamperColumnSql('student', ID, TENANT), new RegExp(`from students where id = '${ID}' and tenant_id = '${TENANT}'$`));
    assert.equal(
      restoreTamperColumnSql('class', ID, TENANT, 'E2E-TAMPERED', ['false', '"Form 1 A"']),
      `update classes set name = 'Form 1 A' where id = '${ID}' and tenant_id = '${TENANT}' and name = 'E2E-TAMPERED';`,
    );
  });
  it('restores a null column to null and quotes the stored value', () => {
    assert.match(restoreTamperColumnSql('invoice', ID, TENANT, 'E2E-TAMPERED', ['true', '']), /set notes = null where/);
    assert.match(restoreTamperColumnSql('student', ID, TENANT, 'E2E-TAMPERED', ['false', '"O\'Brien"']), /set first_name = 'O''Brien' where/);
  });
  it('refuses a "before" row that is not null-flag plus value, instead of writing an empty string', () => {
    assert.throws(() => restoreTamperColumnSql('student', ID, TENANT, 'm', ['false']), /malformed/);
    assert.throws(() => restoreTamperColumnSql('student', ID, TENANT, 'm', []), /malformed/);
    assert.match(restoreTamperColumnSql('student', ID, TENANT, 'm', ['false', '""']), /set first_name = '' where/);
  });
  it('reads the value as one JSON line and restores a multi-line value whole', () => {
    assert.match(readTamperColumnSql('invoice', ID, TENANT), /^select \(notes is null\)::text, coalesce\(to_json\(notes\)::text, 'null'\) from invoices /);
    const stored = JSON.stringify('line one\nline two');
    assert.ok(!stored.includes('\n'), 'the read-back stays on one output line');
    assert.equal(
      restoreTamperColumnSql('invoice', ID, TENANT, 'E2E-TAMPERED', ['false', stored]),
      `update invoices set notes = 'line one\nline two' where id = '${ID}' and tenant_id = '${TENANT}' and notes = 'E2E-TAMPERED';`,
    );
    assert.throws(() => restoreTamperColumnSql('invoice', ID, TENANT, 'm', ['false', 'line one']), /not a JSON string/);
    assert.throws(() => restoreTamperColumnSql('invoice', ID, TENANT, 'm', ['false', '7']), /not a JSON string/);
  });
  it('rejects a non-UUID id or tenant', () => {
    assert.throws(() => readTamperColumnSql('student', "x'; --", TENANT), /not a UUID/);
    assert.throws(() => restoreTamperColumnSql('student', ID, '', 'm', undefined), /not a UUID/);
  });
  it('is what the suite runs every cross-scope PATCH through, around the read-back', () => {
    const suite = readFileSync(fileURLToPath(new URL('./suite.ts', import.meta.url)), 'utf8');
    assert.match(suite, /withUndo\(undo, async \(\) => \{[\s\S]*'PATCH'[\s\S]*const after = await call[\s\S]*\}\);/);
  });
});
