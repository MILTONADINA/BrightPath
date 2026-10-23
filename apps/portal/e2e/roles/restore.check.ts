import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readSessionSettingsSql, restoreSessionSettingsSql } from './restore.ts';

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
