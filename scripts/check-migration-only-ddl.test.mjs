import assert from 'node:assert/strict';
import { fixtureRestoreProof } from './revert-proof-fixture.mjs';

test('G6.2 direct DDL disk fixture rejects and restores', (t) => {
  fixtureRestoreProof(t, 'migration-only-ddl',
    "await client.query('ALTER TABLE pupils ADD COLUMN x text')",
    "await db.rpc('settle_payment', args)", directExecutionFindingsIn);
});
import test from 'node:test';

import {
  directExecutionFindingsIn,
  shellExecutionFindingsIn,
} from './check-migration-only-ddl.mjs';

test('rejects exec_sql RPC calls', () => {
  assert.equal(directExecutionFindingsIn("await db.rpc('exec_sql', { sql })").length, 1);
});

test('rejects concatenated arbitrary-SQL fetch endpoints', () => {
  assert.equal(
    directExecutionFindingsIn("fetch(base + '/rest/v1/rpc/exec', { body })").length,
    1,
  );
});

test('rejects templated arbitrary-SQL fetch endpoints', () => {
  assert.equal(
    directExecutionFindingsIn('fetch(`${base}/rest/v1/rpc/exec_sql`, options)').length,
    1,
  );
});

test('rejects direct driver DDL', () => {
  assert.equal(
    directExecutionFindingsIn("await client.query('ALTER TABLE pupils ADD COLUMN x text')").length,
    1,
  );
});

test('rejects tagged Prisma DDL', () => {
  assert.equal(
    directExecutionFindingsIn('await prisma.$executeRaw`CREATE INDEX x ON pupils(id)`').length,
    1,
  );
});

test('allows domain-specific RPCs', () => {
  assert.deepEqual(directExecutionFindingsIn("await db.rpc('settle_payment', args)"), []);
});

test('ignores arbitrary-SQL examples in JS prose and comments', () => {
  assert.deepEqual(
    directExecutionFindingsIn(
      "const note = \"fetch('/rest/v1/rpc/exec_sql')\"; // client.query('DROP TABLE x')",
    ),
    [],
  );
});

test('rejects arbitrary-SQL shell endpoints', () => {
  assert.equal(
    shellExecutionFindingsIn('curl https://example.test/rest/v1/rpc/exec_sql').length,
    1,
  );
});

test('rejects direct psql DDL commands', () => {
  assert.equal(
    shellExecutionFindingsIn('psql "$DB" -c \'CREATE TABLE unsafe(id int)\'').length,
    1,
  );
});

test('ignores commented shell examples', () => {
  assert.deepEqual(
    shellExecutionFindingsIn('# curl https://example.test/rest/v1/rpc/exec_sql'),
    [],
  );
});

test('allows the migration engine to rebuild a local database', () => {
  assert.deepEqual(shellExecutionFindingsIn('supabase db reset'), []);
});
