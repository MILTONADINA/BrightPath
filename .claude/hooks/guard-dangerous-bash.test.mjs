import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const hookPath = fileURLToPath(
  new URL('./guard-dangerous-bash.mjs', import.meta.url),
);

function runGuard(command) {
  return spawnSync(process.execPath, [hookPath], {
    encoding: 'utf8',
    input: JSON.stringify({ tool_input: { command } }),
  });
}

test('denies destructive SQL hidden in a quoted psql argument', () => {
  const result = runGuard(
    'psql "$DATABASE_URL" -c "DROP TABLE students"',
  );

  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /destructive SQL against a non-local target/);
});

test('denies destructive SQL hidden in a psql heredoc', () => {
  const result = runGuard(
    'psql "$DATABASE_URL" <<\'SQL\'\nDROP TABLE students;\nSQL',
  );

  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /destructive SQL against a non-local target/);
});

test('allows a normal non-destructive psql command', () => {
  const result = runGuard(
    'psql "$DATABASE_URL" -c "SELECT count(*) FROM students"',
  );

  assert.equal(result.status, 0, result.stderr);
});

test('allows quoted documentation that mentions destructive SQL', () => {
  const result = runGuard(
    'printf \'%s\\n\' \'Never run psql "$DATABASE_URL" -c "DROP TABLE students"\'',
  );

  assert.equal(result.status, 0, result.stderr);
});

test('allows destructive SQL against an explicitly local database', () => {
  const result = runGuard(
    'psql postgresql://localhost/brightpath -c "DROP TABLE scratch"',
  );

  assert.equal(result.status, 0, result.stderr);
});

test('does not treat localhost inside the SQL payload as a local target', () => {
  const result = runGuard(
    'psql "$DATABASE_URL" -c "DROP TABLE students; -- localhost"',
  );

  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /destructive SQL against a non-local target/);
});

test('does not let a local PGHOST override a remote connection URI', () => {
  const result = runGuard(
    'PGHOST=localhost psql "postgresql://prod.example.com/brightpath" -c "DROP TABLE students"',
  );

  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /destructive SQL against a non-local target/);
});

test('does not parse PGHOST text inside SQL as connection configuration', () => {
  const result = runGuard(
    'psql "$DATABASE_URL" -c "-- PGHOST=localhost\nDROP TABLE students"',
  );

  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /destructive SQL against a non-local target/);
});

test('does not let env PGHOST override a remote connection URI', () => {
  const result = runGuard(
    'env PGHOST=localhost psql "postgresql://prod.example.com/brightpath" -c "TRUNCATE grades"',
  );

  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /destructive SQL against a non-local target/);
});

test('does not let PGHOST override a remote libpq keyword conninfo', () => {
  const result = runGuard(
    'PGHOST=localhost psql "host=prod.example.com dbname=brightpath" -c "DROP TABLE students"',
  );

  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /destructive SQL against a non-local target/);
});

test('allows a simple database name with an explicitly local PGHOST', () => {
  const result = runGuard(
    'env PGHOST=localhost psql brightpath -c "DROP TABLE scratch"',
  );

  assert.equal(result.status, 0, result.stderr);
});
