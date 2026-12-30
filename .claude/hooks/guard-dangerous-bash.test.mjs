import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const hookPath = fileURLToPath(
  new URL('./guard-dangerous-bash.mjs', import.meta.url),
);

const hostedForms = [
  'db advisors --linked', 'gen types typescript --project-ref test-project',
  'gen types typescript --project-ref=test-project', 'db advisors --linked=true',
  'db push', 'db pull', 'db remote commit', 'functions deploy sample',
  'secrets set TEST=value', 'secrets unset TEST', 'secrets list',
  'link', 'projects list', 'inspect db table-stats',
];
for (const runner of ['supabase', 'pnpm exec supabase', 'npx --yes supabase', 'pnpm dlx supabase', '/opt/bin/supabase']) {
  for (const form of hostedForms) {
    test(`hosted Supabase denied: ${runner} ${form}`, () => {
      const result = runGuard(`${runner} ${form}`);
      assert.equal(result.status, 2, result.stderr);
      assert.match(result.stderr, /hosted Supabase project access \(owner rule: never touched by an agent\) needs a human/);
    });
  }
}
for (const command of [
  'node scripts/check-supabase-advisor.mjs', './scripts/check-supabase-advisor.mjs',
  'pnpm exec node ./scripts/check-supabase-advisor.mjs --update',
  'BP_ALLOW_HOSTED_ADVISOR=owner node /repo/scripts/check-supabase-advisor.mjs',
  'bash -lc "supabase db push"', 'echo "$(supabase projects list)"',
  'env npx --package supabase supabase db pull', 'pnpm dlx supabase@2.120.0 db push',
]) {
  test(`hosted Supabase denied: ${command}`, () => {
    assert.equal(runGuard(command).status, 2);
  });
}
for (const command of [
  'supabase start', 'supabase stop', 'supabase db start', 'supabase db reset',
  'supabase gen types typescript --local', 'supabase db advisors --local',
  'pnpm exec supabase db reset', 'npx supabase db advisors --local',
  'node scripts/check-spec-traceability.mjs',
  'echo "supabase db push --linked"',
  "printf '%s\\n' 'node scripts/check-supabase-advisor.mjs'",
  "cat <<'DOC'\nsupabase db push\nnode scripts/check-supabase-advisor.mjs\nDOC\n",
]) {
  test(`hosted guard preserves local/prose: ${command}`, () => {
    const result = runGuard(command);
    assert.equal(result.status, 0, result.stderr);
  });
}

function runGuard(command, inheritedEnvironment = {}) {
  const env = { ...process.env };
  for (const name of ['PGHOST', 'PGHOSTADDR', 'PGDATABASE', 'PGSERVICE']) {
    delete env[name];
  }
  Object.assign(env, inheritedEnvironment);

  return spawnSync(process.execPath, [hookPath], {
    encoding: 'utf8',
    env,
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

test('denies remote conninfo attached to the long dbname option', () => {
  const result = runGuard(
    'PGHOST=localhost psql --dbname="host=prod.example.com dbname=brightpath" -c "DROP TABLE students"',
  );

  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /destructive SQL against a non-local target/);
});

test('denies remote conninfo attached to the short dbname option', () => {
  const result = runGuard(
    'PGHOST=localhost psql -d"host=prod.example.com dbname=brightpath" -c "TRUNCATE grades"',
  );

  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /destructive SQL against a non-local target/);
});

test('denies an unresolved libpq service passed as dbname', () => {
  const result = runGuard(
    'PGHOST=localhost psql --dbname="service=production" -c "DROP TABLE students"',
  );

  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /destructive SQL against a non-local target/);
});

test('does not let local PGHOST override a remote PGHOSTADDR', () => {
  const result = runGuard(
    'PGHOST=localhost PGHOSTADDR=203.0.113.10 psql brightpath -c "DROP TABLE students"',
  );

  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /destructive SQL against a non-local target/);
});

test('denies an unresolved PGSERVICE despite a local PGHOST', () => {
  const result = runGuard(
    'PGHOST=localhost PGSERVICE=production psql brightpath -c "DROP TABLE students"',
  );

  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /destructive SQL against a non-local target/);
});

test('denies a dynamically substituted dbname despite a local PGHOST', () => {
  const result = runGuard(
    'PGHOST=localhost psql "$(load_prod_conninfo)" -c "DROP TABLE students"',
  );

  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /destructive SQL against a non-local target/);
});

test('does not treat a psql variable assignment as connection conninfo', () => {
  const result = runGuard(
    'psql postgresql://localhost/brightpath -v "host=prod.example.com" -c "DROP TABLE scratch"',
  );

  assert.equal(result.status, 0, result.stderr);
});

test('allows a simple database name with an explicitly local PGHOST', () => {
  const result = runGuard(
    'env PGHOST=localhost psql brightpath -c "DROP TABLE scratch"',
  );

  assert.equal(result.status, 0, result.stderr);
});

test('denies remote destructive SQL after leading whitespace', () => {
  const result = runGuard(
    '  psql "host=prod.example.com dbname=brightpath" -c "DROP TABLE students"',
  );

  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /destructive SQL against a non-local target/);
});

test('denies remote destructive SQL inside a shell group', () => {
  const result = runGuard(
    '( psql "host=prod.example.com dbname=brightpath" -c "DROP TABLE students" )',
  );

  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /destructive SQL against a non-local target/);
});

test('denies remote destructive SQL after env options', () => {
  const result = runGuard(
    'env -i PGHOST=localhost psql --dbname="host=prod.example.com dbname=brightpath" -c "DROP TABLE students"',
  );

  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /destructive SQL against a non-local target/);
});

test('denies remote destructive SQL after a path-qualified env wrapper', () => {
  const result = runGuard(
    '/usr/bin/env -- PGHOST=localhost psql --dbname="host=prod.example.com dbname=brightpath" -c "DROP TABLE students"',
  );

  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /destructive SQL against a non-local target/);
});

test('denies remote destructive SQL after command and its option separator', () => {
  const result = runGuard(
    'command -- psql --dbname="host=prod.example.com dbname=brightpath" -c "DROP TABLE students"',
  );

  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /destructive SQL against a non-local target/);
});

test('denies remote destructive SQL invoked through exec', () => {
  const result = runGuard(
    'exec psql --dbname="host=prod.example.com dbname=brightpath" -c "DROP TABLE students"',
  );

  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /destructive SQL against a non-local target/);
});

test('denies remote dbname in a clustered short option', () => {
  const result = runGuard(
    'PGHOST=localhost psql -Xd"host=prod.example.com dbname=brightpath" -c "DROP TABLE students"',
  );

  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /destructive SQL against a non-local target/);
});

test('denies remote host in a clustered short option', () => {
  const result = runGuard(
    'PGHOST=localhost psql -Xhprod.example.com brightpath -c "DROP TABLE students"',
  );

  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /destructive SQL against a non-local target/);
});

test('denies remote dbname in an unambiguous long option abbreviation', () => {
  const result = runGuard(
    'PGHOST=localhost psql --db="host=prod.example.com dbname=brightpath" -c "DROP TABLE students"',
  );

  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /destructive SQL against a non-local target/);
});

test('denies remote host in an unambiguous long option abbreviation', () => {
  const result = runGuard(
    'PGHOST=localhost psql --ho=prod.example.com brightpath -c "DROP TABLE students"',
  );

  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /destructive SQL against a non-local target/);
});

test('denies a positional-parameter dbname despite a local PGHOST', () => {
  const result = runGuard(
    'PGHOST=localhost psql "$1" -c "DROP TABLE students"',
  );

  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /destructive SQL against a non-local target/);
});

test('denies an inherited remote PGHOSTADDR despite an inline local PGHOST', () => {
  const result = runGuard(
    'PGHOST=localhost psql brightpath -c "DROP TABLE students"',
    { PGHOSTADDR: '203.0.113.10' },
  );

  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /destructive SQL against a non-local target/);
});

test('denies an inherited unresolved PGSERVICE despite an inline local PGHOST', () => {
  const result = runGuard(
    'PGHOST=localhost psql brightpath -c "DROP TABLE students"',
    { PGSERVICE: 'production' },
  );

  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /destructive SQL against a non-local target/);
});

test('does not treat a lowercase pghost assignment as overriding inherited PGHOST', () => {
  const result = runGuard(
    'pghost=localhost psql brightpath -c "DROP TABLE students"',
    { PGHOST: 'prod.example.com' },
  );

  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /destructive SQL against a non-local target/);
});

for (const [wrapper, command] of [
  ['sudo', 'sudo -E psql "host=prod.example.com dbname=brightpath" -c "DROP TABLE students"'],
  ['time', 'time psql "host=prod.example.com dbname=brightpath" -c "DROP TABLE students"'],
  ['nice', 'nice -n 5 psql "host=prod.example.com dbname=brightpath" -c "DROP TABLE students"'],
  ['timeout', 'timeout 5 psql "host=prod.example.com dbname=brightpath" -c "DROP TABLE students"'],
  ['stdbuf', 'stdbuf -oL psql "host=prod.example.com dbname=brightpath" -c "DROP TABLE students"'],
  ['xargs', 'printf x | xargs psql "host=prod.example.com dbname=brightpath" -c "DROP TABLE students"'],
]) {
  test(`denies remote destructive SQL invoked through ${wrapper}`, () => {
    const result = runGuard(command);

    assert.equal(result.status, 2, result.stderr);
    assert.match(result.stderr, /destructive SQL against a non-local target/);
  });
}

for (const [parameter, value] of [
  ['host', 'prod.example.com'],
  ['hostaddr', '203.0.113.10'],
  ['service', 'production'],
]) {
  test(`denies a remote ${parameter} overriding a local URI authority`, () => {
    const result = runGuard(
      `psql "postgresql://localhost/brightpath?${parameter}=${value}" -c "DROP TABLE students"`,
    );

    assert.equal(result.status, 2, result.stderr);
    assert.match(result.stderr, /destructive SQL against a non-local target/);
  });
}

test('allows non-connection URI query parameters on a local target', () => {
  const result = runGuard(
    'psql "postgresql://localhost/brightpath?application_name=audit" -c "DROP TABLE scratch"',
  );

  assert.equal(result.status, 0, result.stderr);
});

test('denies destructive psql when xargs can supply an unseen connection target', () => {
  const result = runGuard(
    'printf \'%s\\n\' \'host=prod.example.com dbname=brightpath\' | PGHOST=localhost xargs psql -c "DROP TABLE students"',
  );

  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /destructive SQL against a non-local target/);
});

for (const [label, command] of [
  ['input', '< /dev/null psql "host=prod.example.com dbname=brightpath" -c "DROP TABLE students"'],
  ['output', '> /tmp/guard-probe.log psql "host=prod.example.com dbname=brightpath" -c "DROP TABLE students"'],
  ['attached file-descriptor', '2>/tmp/guard-probe.err psql "host=prod.example.com dbname=brightpath" -c "DROP TABLE students"'],
  ['assignment then input', 'PGHOST=localhost < /dev/null psql "host=prod.example.com dbname=brightpath" -c "DROP TABLE students"'],
]) {
  test(`denies remote destructive SQL after a leading ${label} redirection`, () => {
    const result = runGuard(command);

    assert.equal(result.status, 2, result.stderr);
    assert.match(result.stderr, /destructive SQL against a non-local target/);
  });
}

test('denies remote destructive SQL after a shell line continuation', () => {
  const result = runGuard(
    'PGHOST=localhost \\\npsql "host=prod.example.com dbname=brightpath" -c "DROP TABLE students"',
  );

  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /destructive SQL against a non-local target/);
});

test('does not mistake a psql redirection for the positional database', () => {
  const result = runGuard(
    'PGHOST=localhost psql < /dev/null "host=prod.example.com dbname=brightpath" -c "DROP TABLE students"',
  );

  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /destructive SQL against a non-local target/);
});

test('allows a psql-named shell function definition containing documentation', () => {
  const result = runGuard(
    'psql() { printf \'%s\\n\' \'DROP TABLE is only documentation\'; }',
  );

  assert.equal(result.status, 0, result.stderr);
});

test('does not parse host text inside a conninfo application name as a target', () => {
  const result = runGuard(
    'psql "host=localhost dbname=brightpath application_name=\'audit host=prod.example.com\'" -c "DROP TABLE scratch"',
  );

  assert.equal(result.status, 0, result.stderr);
});

test('denies remote destructive SQL in a double-quoted command substitution', () => {
  const result = runGuard(
    'result="$(psql \'host=prod.example.com dbname=brightpath\' -c \'DROP TABLE students\')"',
  );

  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /destructive SQL against a non-local target/);
});

test('denies remote destructive SQL in double-quoted backticks', () => {
  const result = runGuard(
    'printf \'%s\' "`psql \'host=prod.example.com dbname=brightpath\' -c \'DROP TABLE students\'`"',
  );

  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /destructive SQL against a non-local target/);
});

test('denies remote destructive SQL inside a nested shell command string', () => {
  const result = runGuard(
    'bash -c \'psql postgresql://prod.example/db -c "DROP TABLE users"\'',
  );

  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /destructive SQL against a non-local target/);
});

for (const [label, command] of [
  ['path-qualified sh with clustered flags', '/bin/sh -ec \'psql "host=prod.example.com dbname=brightpath" -c "TRUNCATE users"\''],
  ['zsh login shell', 'zsh -lc \'psql postgresql://prod.example/brightpath -c "DROP DATABASE brightpath"\''],
  ['zsh attached named option', 'zsh -ocorrect -c \'psql postgresql://prod.example/brightpath -c "DROP TABLE users"\''],
  ['bash long option', 'bash --noprofile -c \'psql postgresql://prod.example/brightpath -c "DROP SCHEMA public"\''],
  ['bash value option', 'bash -O extglob -c \'psql postgresql://prod.example/brightpath -c "DROP TABLE users"\''],
]) {
  test(`denies remote destructive SQL inside ${label}`, () => {
    const result = runGuard(command);

    assert.equal(result.status, 2, result.stderr);
    assert.match(result.stderr, /destructive SQL against a non-local target/);
  });
}

test('allows nested destructive SQL against an explicitly local database', () => {
  const result = runGuard(
    'bash -c \'psql postgresql://localhost/brightpath -c "DROP TABLE scratch"\'',
  );

  assert.equal(result.status, 0, result.stderr);
});

test('allows nested shell prose that only documents destructive SQL', () => {
  const result = runGuard(
    'bash -c \'printf "%s\\n" "Never run psql production -c DROP TABLE"\'',
  );

  assert.equal(result.status, 0, result.stderr);
});

for (const [label, command] of [
  ['combined short options', 'env -iuPGHOST psql "host=prod.example.com dbname=brightpath" -c "DROP TABLE students"'],
  ['the legacy clear-environment option', 'env - psql "host=prod.example.com dbname=brightpath" -c "DROP TABLE students"'],
  ['an attached chdir option', 'env -C/tmp psql "host=prod.example.com dbname=brightpath" -c "DROP TABLE students"'],
  ['a short split-string option', 'env -S \'psql "host=prod.example.com dbname=brightpath" -c "DROP TABLE students"\''],
  ['a long split-string option', 'env --split-string=\'psql "host=prod.example.com dbname=brightpath" -c "DROP TABLE students"\''],
]) {
  test(`denies remote destructive SQL after env ${label}`, () => {
    const result = runGuard(command);

    assert.equal(result.status, 2, result.stderr);
    assert.match(result.stderr, /destructive SQL against a non-local target/);
  });
}

for (const [wrapper, command] of [
  ['clustered sudo options', 'sudo -Eu root psql "host=prod.example.com dbname=brightpath" -c "DROP TABLE students"'],
  ['BSD time options', '/usr/bin/time -l psql "host=prod.example.com dbname=brightpath" -c "DROP TABLE students"'],
  ['attached nice adjustment', 'nice -n5 psql "host=prod.example.com dbname=brightpath" -c "DROP TABLE students"'],
  ['clustered timeout options', 'timeout -vk 1 5 psql "host=prod.example.com dbname=brightpath" -c "DROP TABLE students"'],
  ['abbreviated stdbuf option', 'stdbuf --out=L psql "host=prod.example.com dbname=brightpath" -c "DROP TABLE students"'],
  ['clustered xargs options', 'printf x | xargs -tn 1 psql "host=prod.example.com dbname=brightpath" -c "DROP TABLE students"'],
]) {
  test(`denies remote destructive SQL after ${wrapper}`, () => {
    const result = runGuard(command);

    assert.equal(result.status, 2, result.stderr);
    assert.match(result.stderr, /destructive SQL against a non-local target/);
  });
}

for (const [label, command] of [
  ['split short flags', 'rm -r -f /Users/example/BrightPath'],
  ['path-qualified executable', '/bin/rm -r -f /Users/example/BrightPath'],
  ['long flags', 'rm --recursive --force /Users/example/BrightPath'],
  ['flags after an operand', 'rm /Users/example/BrightPath -r -f'],
  ['an option terminator', 'rm -rf -- /Users/example/BrightPath'],
  ['an unrelated safe-path command', 'printf /tmp/harmless; rm -rf /Users/example/BrightPath'],
  ['mixed safe and unsafe targets', 'rm -rf /tmp/harmless /Users/example/BrightPath'],
  ['a traversal out of a safe path', 'rm -rf /tmp/../Users/example/BrightPath'],
  ['an unresolved safe-looking fallback', 'rm -rf "${TARGET:-/tmp/harmless}"'],
  ['a command wrapper', 'command -- rm --recursive --force /Users/example/BrightPath'],
  ['a nested shell', 'bash -c \'rm -rf /Users/example/BrightPath\''],
  ['targets supplied by xargs', 'printf /Users/example/BrightPath | xargs rm -rf'],
]) {
  test(`denies recursive forced rm with ${label}`, () => {
    const result = runGuard(command);

    assert.equal(result.status, 2, result.stderr);
    assert.match(result.stderr, /rm -rf outside temp\/build dirs needs a human/);
  });
}

for (const [label, command] of [
  ['a quoted temp target', 'rm -r -f "/tmp/guard fixture"'],
  ['the TMPDIR variable', 'rm --recursive --force "$TMPDIR/guard-fixture"'],
  ['a node_modules target', 'rm -rf apps/portal/node_modules/.vite'],
  ['a Dart build target', 'rm -rf apps/flutter/.dart_tool'],
  ['a coverage target', 'rm -rf backend/coverage'],
  ['no force flag', 'rm -r /Users/example/BrightPath'],
  ['no recursive flag', 'rm -f /Users/example/BrightPath'],
  ['quoted documentation', 'printf "%s\\n" "rm -rf /Users/example/BrightPath"'],
]) {
  test(`allows recursive-delete guard input with ${label}`, () => {
    const result = runGuard(command);

    assert.equal(result.status, 0, result.stderr);
  });
}

for (const [label, command] of [
  ['global -C reset', 'git -C /Users/example/BrightPath reset --hard HEAD'],
  ['worktree restore', 'git restore apps/portal/src/App.tsx'],
  ['explicit path checkout', 'git checkout -- apps/portal/src/App.tsx'],
  ['leading-plus protected refspec', 'git push origin +main'],
]) {
  test(`denies destructive Git syntax with ${label}`, () => {
    const result = runGuard(command);

    assert.equal(result.status, 2, result.stderr);
  });
}

for (const [label, command, reason] of [
  ['stacked global options', 'git --no-pager -C /Users/example/BrightPath reset HEAD --merge', /git reset --hard\/--merge/],
  ['nested reset', 'bash -c \'git reset --keep HEAD\'', /git reset --hard\/--merge/],
  ['restore with explicit worktree', 'git restore --staged --worktree apps/portal/src/App.tsx', /git checkout\/restore overwrites/],
  ['old checkout tree and path form', 'git checkout HEAD -- apps/portal/src/App.tsx', /git checkout\/restore overwrites/],
  ['checkout conflict-side path mode', 'git checkout --ours apps/portal/src/App.tsx', /git checkout\/restore overwrites/],
  ['forced branch checkout', 'git checkout -qf feature', /git checkout\/restore overwrites/],
  ['forced destination refspec', 'git push origin +feature:main', /force-push to main\/master/],
  ['fully qualified forced refspec', 'git push origin +refs/heads/feature:refs/heads/main', /force-push to main\/master/],
  ['protected branch deletion', 'git push origin --delete master', /force-push to main\/master/],
  ['force with all branches', 'git push --force --all origin', /force-push to main\/master/],
  ['global-option stash', 'git -C /Users/example/BrightPath stash push', /git stash discards/],
  ['global-option clean', 'git -C /Users/example/BrightPath clean -fd', /git clean deletes/],
  ['global-option history rewrite', 'git -C /Users/example/BrightPath filter-repo', /git history rewrite/],
  ['global-option hook bypass', 'git -C /Users/example/BrightPath commit --no-verify', /git hook bypass/],
  ['short hook bypass', 'git commit -n -m x', /git hook bypass/],
  ['Husky environment bypass', 'HUSKY=0 git commit -m x', /git hook bypass/],
  ['env-wrapped Husky bypass', 'env HUSKY=0 git commit -m x', /git hook bypass/],
  ['inline hooksPath bypass', 'git -c core.hooksPath=/dev/null commit -m x', /git hook bypass/],
  ['attached inline hooksPath bypass', 'git -ccore.hooksPath=/dev/null commit -m x', /git hook bypass/],
  ['config-env hooksPath bypass', 'HOOKS=/dev/null git --config-env=core.hooksPath=HOOKS commit -m x', /git hook bypass/],
]) {
  test(`denies parsed Git invocation with ${label}`, () => {
    const result = runGuard(command);

    assert.equal(result.status, 2, result.stderr);
    assert.match(result.stderr, reason);
  });
}

for (const [label, command] of [
  ['a global-option status', 'git --no-pager -C /Users/example/BrightPath status'],
  ['stash list', 'git -C /Users/example/BrightPath stash list'],
  ['stash show', 'git stash show --stat stash@{0}'],
  ['staged-only restore', 'git restore --staged apps/portal/src/App.tsx'],
  ['a branch switch', 'git switch feature'],
  ['an attached new-branch value', 'git checkout -bfeature'],
  ['a clustered attached new-branch value', 'git checkout -qbfeature'],
  ['a normal protected-branch push', 'git push origin main'],
  ['a force push to an unprotected destination', 'git push origin +main:feature'],
  ['an attached push-option value', 'git push -oforce-ci origin main'],
  ['a clustered attached push-option value', 'git push -qoforce-ci origin main'],
  ['a clean exclude value', 'git clean -e force -n'],
  ['a clustered clean exclude value', 'git clean -neforce'],
  ['a reset path named like an option', 'git reset -- --hard'],
  ['a reset pathspec filename named like a mode', 'git reset --pathspec-from-file --hard'],
  ['quoted documentation', 'printf "%s\\n" "git reset --hard; git push origin +main"'],
]) {
  test(`allows parsed Git invocation with ${label}`, () => {
    const result = runGuard(command);

    assert.equal(result.status, 0, result.stderr);
  });
}

for (const [label, command] of [
  ['new global flag', 'git --no-lazy-fetch reset --hard HEAD'],
  ['reset option abbreviation', 'git reset --har HEAD'],
  ['checkout ours shorthand', 'git checkout -2 apps/portal/src/App.tsx'],
  ['checkout theirs shorthand', 'git checkout -3 apps/portal/src/App.tsx'],
  ['shell option terminator before command string', 'bash -c -- \'git reset --hard HEAD\''],
  ['implicit stash push with a read-like message', 'git stash -m list'],
  ['interactive clean', 'git clean -i'],
  ['push branches alias', 'git push --force --branches origin'],
  ['forced protected wildcard', 'git push origin +refs/heads/m*:refs/heads/m*'],
  ['force push with unresolved default refspec', 'git push --force origin'],
  ['inline destructive alias', 'git -c \'alias.wipe=reset --hard\' wipe'],
  ['attached inline destructive alias', 'git \'-calias.wipe=reset --hard\' wipe'],
  ['inline destructive shell alias', 'git -c \'alias.wipe=!git reset --hard\' wipe'],
  ['environment-defined destructive alias', 'ALIAS_VALUE=\'reset --hard\' git --config-env=alias.wipe=ALIAS_VALUE wipe'],
  ['inline destructive alias with injected global options', 'git -c \'alias.wipe=-c color.ui=false reset --hard\' wipe'],
  ['abbreviated checkout force', 'git checkout --for feature'],
  ['abbreviated protected deletion', 'git push origin --del main'],
  ['unresolved force-with-lease refspec', 'git push --force-with-lease origin'],
  ['abbreviated interactive clean', 'git clean --inter'],
  ['implicit stash push with attached message', 'git stash --message=show'],
  ['implicit stash push with help-looking message', 'git stash -m --help'],
  ['abbreviated worktree restore combined with staged', 'git restore --workt --staged apps/portal/src/App.tsx'],
  ['symbolic forced destination', 'git push --force origin HEAD'],
  ['leading-plus symbolic destination', 'git push origin +@'],
  ['forced matching refspec', 'git push origin +:'],
  ['clean with force requirement disabled', 'git -c clean.requireForce=false clean'],
  ['hard reset after a pathspec-file reset', 'git reset --pathspec-from-file paths; git reset --hard HEAD'],
  ['ambiguous branch-or-path checkout', 'git checkout feature'],
  ['single path checkout', 'git checkout apps/portal/src/App.tsx'],
  ['dot path checkout', 'git checkout .'],
  ['unresolved force push after recurse-submodules value', 'git push --recurse-submodules check --force origin'],
  ['unresolved force push after abbreviated recurse-submodules value', 'git push --recurse check --force origin'],
  ['nested shell rm after option terminator', 'sh -c -- \'rm -rf /Users/example/BrightPath\''],
]) {
  test(`denies hostile-review Git bypass with ${label}`, () => {
    const result = runGuard(command);

    assert.equal(result.status, 2, result.stderr);
  });
}

for (const [label, command] of [
  ['short clean dry-run', 'git clean -nd'],
  ['long clean dry-run', 'git clean --dry-run --force --directories'],
  ['clean short help', 'git clean -h'],
  ['clean long help', 'git clean --help'],
  ['stash short help', 'git stash -h'],
  ['stash long help', 'git stash --help'],
  ['stash subcommand help', 'git stash push --help'],
  ['stash clustered help', 'git stash -qh'],
  ['stash list after an option', 'git stash -q list'],
  ['dry-run force push', 'git push --dry-run --force origin'],
  ['short dry-run mirror push', 'git push -n --mirror origin'],
  ['explicit unprotected force refspec', 'git push --force origin feature'],
  ['tags-only force push', 'git push --force --tags origin'],
  ['force-if-includes without a lease', 'git push --force-if-includes origin main'],
  ['unprotected forced wildcard', 'git push origin +refs/heads/feature/*:refs/heads/feature/*'],
  ['read-only inline alias', 'git -c alias.st=status st'],
  ['negated checkout force in explicit branch mode', 'git checkout --force --no-force -bfeature'],
  ['abbreviated staged-only restore', 'git restore --stag apps/portal/src/App.tsx'],
  ['environment alias configured but not invoked', 'ALIAS_VALUE=\'reset --hard\' git --config-env=alias.wipe=ALIAS_VALUE status'],
  ['explicit feature force push after recurse-submodules value', 'git push --recurse-submodules check --force origin feature'],
]) {
  test(`allows hostile-review Git non-mutation with ${label}`, () => {
    const result = runGuard(command);

    assert.equal(result.status, 0, result.stderr);
  });
}
