import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { bindAccount } from './accounts.ts';
import { parseRows, requireUuid, uuidOrNull } from './seed-io.ts';

const UUID = '3f2b8c1e-9a4d-4e57-8b21-0c6d5a7e9f10';

describe('psql row parsing keeps column positions', () => {
  it('keeps an empty first column instead of shifting the others left', () => {
    assert.deepEqual(parseRows('\t' + UUID + '\n'), [['', UUID]]);
    assert.deepEqual(parseRows('a\t\tc\r\n'), [['a', '', 'c']]);
  });
});

describe('identity values are never silently empty', () => {
  it('writes a tenant-wide row only for null, and throws for an empty or malformed id', () => {
    assert.equal(uuidOrNull('org', null), 'null');
    assert.equal(uuidOrNull('org', UUID), `'${UUID}'`);
    assert.throws(() => uuidOrNull('org', ''), /not a UUID/);
    assert.throws(() => uuidOrNull('org', "x'; drop table profiles; --"), /not a UUID/);
  });
  it('refuses to bind an account to an empty user id', () => {
    const draft = { key: 'A.admin', role: 'admin', tenant: 'A', school: 's1', email: 'e@e2e.brightpath.test', password: 'p' } as const;
    assert.throws(() => bindAccount(draft, ''), /empty string/);
    assert.equal(bindAccount(draft, UUID).userId, UUID);
    assert.equal(requireUuid('x', UUID), UUID);
  });
});
