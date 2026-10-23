import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readSessionSettingsSql, restoreSessionSettingsSql, withUndo } from './restore.ts';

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
  it('accepts an endpoint with nothing to undo', async () => {
    assert.equal(await withUndo(undefined, async () => 'ok'), 'ok');
  });
  it('is what the suite runs every matrix endpoint through', () => {
    const suite = readFileSync(fileURLToPath(new URL('./suite.ts', import.meta.url)), 'utf8');
    assert.match(suite, /withUndo\(ep\.restore\?\.\(\), \(\) => call\(/);
  });
});
