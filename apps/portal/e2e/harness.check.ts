import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { FRESH_SIGN_IN_PRINCIPALS, usesSharedSession } from './auth-principals.ts';
import { runRoles, type RunDeps } from './run-roles.ts';
import type { LocalEnv } from './seed/local-env.ts';
import { portalServerEnv } from './seed/web-env.ts';
import { nextUnspentStep } from './totp.ts';

/**
 * The wiring around the role suite: the main Playwright config must leave it
 * alone, its own config must find it, and the offline checks must be reachable
 * from the scripts that people run. These have no database or browser.
 */
const e2eDir = path.dirname(fileURLToPath(import.meta.url));
const portalDir = path.dirname(e2eDir);
const read = (p: string): string => readFileSync(path.join(portalDir, p), 'utf8');
/** Source without comments: a commented-out `testIgnore` must not satisfy a check. */
const code = (p: string): string => read(p).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
const scripts = (JSON.parse(read('package.json')) as { scripts: Record<string, string> }).scripts;

function checkFiles(dir: string): string[] {
  return readdirSync(path.join(e2eDir, dir), { withFileTypes: true }).flatMap((entry) => {
    const rel = path.posix.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : checkFiles(rel);
    return entry.name.endsWith('.check.ts') ? [rel] : [];
  });
}

describe('the role suite is kept apart from the default suite', () => {
  it('playwright.config.ts ignores roles/** and playwright.roles.config.ts runs only e2e/roles', () => {
    assert.match(code('playwright.config.ts'), /testIgnore:\s*\[[^\]]*'roles\/\*\*'/);
    assert.match(code('playwright.roles.config.ts'), /testDir:\s*'\.\/e2e\/roles'/);
    assert.match(code('playwright.roles.config.ts'), /forbidOnly:\s*true/);
  });
  it('run-roles.ts seeds, then runs Playwright with the roles config', () => {
    const run = read('e2e/run-roles.ts');
    assert.match(run, /'--config', 'playwright\.roles\.config\.ts'/);
    assert.ok(run.indexOf('await seedRoles()') < run.indexOf("'playwright', 'test'"), 'seed runs before Playwright');
  });
  it('the README counts the spec files that exist', () => {
    const specs = readdirSync(path.join(e2eDir, 'roles')).filter((f) => f.endsWith('.spec.ts'));
    const readme = read('e2e/roles/README.md');
    // writes.spec.ts is the one spec that is not a role.
    assert.ok(readme.includes(`${specs.length - 1} per-role specs`), `README names ${specs.length - 1} per-role specs`);
    for (const spec of specs) assert.ok(readme.includes(spec), `README names ${spec}`);
  });
});

describe('the offline checks cannot be forgotten', () => {
  it('e2e:roles:check lists every *.check.ts of the harness', () => {
    const listed = scripts['e2e:roles:check'] ?? '';
    const harness = [...checkFiles('roles'), ...checkFiles('seed'), 'global-setup.check.ts', 'harness.check.ts'];
    for (const file of harness) assert.ok(listed.includes(`e2e/${file}`), `e2e:roles:check runs ${file}`);
  });
  it('e2e:roles runs e2e:roles:verify before it seeds anything', () => {
    assert.match(scripts['e2e:roles'] ?? '', /^pnpm run e2e:roles:verify && tsx e2e\/run-roles\.ts$/);
  });
  it('the role typecheck does not cover the unrelated specs of e2e/', () => {
    const tsconfig = JSON.parse(read('e2e/tsconfig.roles.json')) as { include: string[] };
    assert.ok(!tsconfig.include.some((g) => g === './**/*.ts' || g === '**/*.ts'), 'no whole-directory glob');
    for (const g of ['./roles/**/*.ts', './seed/**/*.ts']) assert.ok(tsconfig.include.includes(g), g);
    assert.ok(!tsconfig.include.some((g) => g.endsWith('playwright.config.ts')), 'the default config is not part of the role harness');
  });
});

/** The Playwright CLI as the scripts run it, with no stack variables: a --list that needs the stack fails here. */
function listTests(config: string | undefined): { status: number | null; out: string; report: string } {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('E2E_') && k !== 'APP_URL'));
  const args = ['test', ...(config ? ['--config', config] : []), '--list', '--reporter=json'];
  const res = spawnSync(path.join(portalDir, 'node_modules/.bin/playwright'), args, { cwd: portalDir, env, encoding: 'utf8' });
  return { status: res.status, out: `${res.stdout}${res.stderr}`, report: res.stdout };
}
/**
 * The spec files the JSON reporter listed, and how many tests they hold. The JSON report is the
 * reporter's stdout only: a spec's NOT VERIFIED notices go to stderr and would follow the JSON.
 */
function listed(report: string): { files: string[]; tests: number } {
  const parsed = JSON.parse(report.slice(report.indexOf('{'))) as { suites: { file: string }[]; stats: { skipped: number } };
  return { files: parsed.suites.map((s) => s.file), tests: parsed.stats.skipped };
}

describe('the Playwright configs behave as the wiring says (behavioural)', () => {
  it('playwright.roles.config.ts --list enumerates every role spec without a stack', () => {
    const { status, out, report } = listTests('playwright.roles.config.ts');
    assert.equal(status, 0, out.slice(0, 400));
    const { files, tests } = listed(report);
    assert.ok(tests > 0, 'role tests are listed');
    const specs = readdirSync(path.join(e2eDir, 'roles')).filter((f) => f.endsWith('.spec.ts')).sort();
    assert.deepEqual([...files].sort(), specs);
  });
  it('the default config lists no roles/ test', () => {
    const { status, out, report } = listTests(undefined);
    assert.equal(status, 0, out.slice(0, 400));
    const { files, tests } = listed(report);
    assert.ok(tests > 0, 'the default suite is not empty');
    assert.deepEqual(files.filter((f) => f.split(/[\\/]/)[0] === 'roles'), []);
  });
  it('without --list the roles config does not fall back to placeholders (it needs the stack)', () => {
    const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('E2E_')));
    const res = spawnSync(path.join(portalDir, 'node_modules/.bin/playwright'), ['test', '--config', 'playwright.roles.config.ts', '--grep', 'no-such-test'], {
      cwd: portalDir, env: { ...env, E2E_DB_URL: 'postgresql://db.example.supabase.co:5432/postgres', E2E_SUPABASE_URL: 'http://127.0.0.1:1', E2E_SUPABASE_ANON_KEY: 'k', E2E_SUPABASE_SERVICE_KEY: 'k' }, encoding: 'utf8',
    });
    assert.notEqual(res.status, 0, 'a hosted database host stops the run');
    assert.match(`${res.stdout}${res.stderr}`, /only runs against 127\.0\.0\.1 or localhost/);
  });
});

describe('run-roles.ts: health probe, seed order and exit codes (behavioural)', () => {
  const stack: LocalEnv = {
    apiUrl: 'http://127.0.0.1:54321', dbUrl: 'postgresql://127.0.0.1:54322/postgres', backendUrl: 'http://127.0.0.1:3000', portalUrl: 'http://localhost:8080',
    anonKey: 'k', serviceKey: 'k', publishableKey: 'k',
  };
  function deps(over: Partial<RunDeps>): { d: RunDeps; calls: string[] } {
    const calls: string[] = [];
    const d: RunDeps = {
      resolveEnv: () => { calls.push('resolve'); return stack; },
      backendHealthy: async (url) => { calls.push(`health ${url}`); return true; },
      seed: async () => { calls.push('seed'); },
      playwright: (args) => { calls.push(`playwright ${args.join(' ')}`); return 0; },
      report: (m) => { calls.push(`report ${m}`); },
      ...over,
    };
    return { d, calls };
  }
  it('an unreachable backend exits 2 and neither seeds nor runs Playwright', async () => {
    const { d, calls } = deps({ backendHealthy: async () => false });
    assert.equal(await runRoles([], d), 2);
    assert.deepEqual(calls.map((c) => c.split(' ')[0]), ['resolve', 'report']);
    assert.match(calls[1], /http:\/\/127\.0\.0\.1:3000/);
  });
  it('seeds first, then runs Playwright with the roles config and the extra arguments, and returns its code', async () => {
    const { d, calls } = deps({ playwright: (args) => { calls.push(`playwright ${args.join(' ')}`); return 7; } });
    assert.equal(await runRoles(['--grep', 'owner'], d), 7);
    assert.deepEqual(calls, ['resolve', 'health http://127.0.0.1:3000', 'seed', 'playwright playwright test --config playwright.roles.config.ts --grep owner']);
  });
  it('a Playwright that died without an exit code is a failure (1)', async () => {
    assert.equal(await runRoles([], deps({ playwright: () => null }).d), 1);
  });
  it('a failed seed or a refused environment never reaches Playwright', async () => {
    const seeded = deps({ seed: async () => { throw new Error('seed failed'); } });
    await assert.rejects(runRoles([], seeded.d), /seed failed/);
    assert.ok(!seeded.calls.some((c) => c.startsWith('playwright')));
    const refused = deps({ resolveEnv: () => { throw new Error('host is not local'); } });
    await assert.rejects(runRoles([], refused.d), /not local/);
    assert.deepEqual(refused.calls, []);
  });
});

describe('every Playwright and probe request refuses redirects and re-asserts the local host', () => {
  const support = code('e2e/roles/support.ts');
  it('tokenFor, call and the logout probe send maxRedirects: 0', () => {
    assert.equal(support.match(/maxRedirects: 0/g)?.length, 3);
    for (const verb of ['request.post(', 'request.fetch(', 'context.request.get(']) {
      const at = support.indexOf(verb);
      assert.ok(at >= 0, verb);
      assert.match(support.slice(at, at + 160), /maxRedirects: 0/, `${verb} carries maxRedirects`);
    }
  });
  it('they assert the host before sending a token', () => {
    assert.equal(support.match(/assertLocalHost\(/g)?.length, 3);
  });
  it('the unauthenticated health probes refuse redirects and time out', () => {
    assert.match(code('e2e/seed-roles.ts'), /api\/v1\/health`, \{ redirect: 'error', signal: AbortSignal\.timeout\(5_000\) \}/);
    assert.match(code('e2e/run-roles.ts'), /api\/v1\/health`, \{ redirect: 'error', signal: AbortSignal\.timeout\(5_000\) \}/);
    assert.match(code('e2e/run-roles.ts'), /assertLocalHost\('Backend', backendUrl\)/);
  });
});

describe('the portal dev server only knows the local stack', () => {
  const local: LocalEnv = {
    apiUrl: 'http://127.0.0.1:54321',
    dbUrl: 'postgresql://127.0.0.1:54322/postgres',
    backendUrl: 'http://127.0.0.1:3000',
    portalUrl: 'http://localhost:8080',
    anonKey: 'a',
    serviceKey: 's',
    publishableKey: 'p',
  };
  it('pins every backend base URL the portal reads to the local backend', () => {
    const env = portalServerEnv(local);
    assert.equal(env.VITE_API_URL, `${local.backendUrl}/api/v1`);
    assert.equal(env.VITE_API_BASE_URL, local.backendUrl);
    assert.equal(env.VITE_SUPABASE_URL, local.apiUrl);
  });
  it('refuses a hosted backend or Auth URL', () => {
    assert.throws(() => portalServerEnv({ ...local, backendUrl: 'https://api.example.com' }), /Backend host/);
    assert.throws(() => portalServerEnv({ ...local, apiUrl: 'https://x.supabase.co' }), /Auth API host/);
  });
  it('playwright.roles.config.ts hands exactly that environment to the dev server', () => {
    assert.match(code('playwright.roles.config.ts'), /env:\s*portalServerEnv\(local\)/);
  });
});

describe('the logout proof keeps both of its checks, in order', () => {
  const support = code('e2e/roles/support.ts');
  const body = support.slice(support.indexOf('export async function logoutAndAssertCleared'));
  it('asks the Auth server to refuse the signed-out token', () => {
    assert.match(body, /get\(`\$\{local\.apiUrl\}\/auth\/v1\/user`/);
    assert.match(body, /expect\(\[401, 403\][^)]*\)\.toContain\(revoked\.status\(\)\)/);
  });
  it('sends the stored access token as the Bearer credential, so a 401 proves revocation, and the apikey the gateway needs', () => {
    assert.match(body, /Authorization:\s*`Bearer \$\{accessToken\}`/);
    assert.match(body, /expect\(accessToken,[^)]*\)\.toBeTruthy\(\)/);
    assert.match(body, /headers:\s*\{\s*apikey:\s*local\.anonKey,\s*Authorization:/);
    assert.ok(body.indexOf('expect(accessToken') < body.indexOf('Authorization'), 'the token guard precedes the request');
  });
  it('checks leftover auth state after logout and again after Back, after the revocation', () => {
    const at = [...body.matchAll(/expect\(await leftoverAuthState\(page, context\)/g)].map((m) => m.index ?? -1);
    assert.equal(at.length, 2);
    assert.ok(body.indexOf('revoked.status()') < at[0], 'revocation is asserted before the state check');
    assert.ok(body.indexOf('page.goBack()') < at[1], 'the second state check is after Back');
  });
  it('leftoverAuthState reads localStorage, sessionStorage and cookies', () => {
    const fn = support.slice(support.indexOf('export async function leftoverAuthState'), support.indexOf('const SESSION_STORAGE_KEY'));
    for (const part of ['localStorage', 'sessionStorage', 'context.cookies()']) assert.ok(fn.includes(part), part);
  });
  it('finds the logout control by role, never by bare text an audit row can also carry', () => {
    assert.match(body, /const control = page\.getByRole\('button', \{ name: \/\^\(logout\|sign out\)\$\/i \}\)/);
    assert.doesNotMatch(body, /getByText\(\/\^\(logout/);
  });
  it('keeps a protected history entry behind the one logout replaces, so Back cannot land on about:blank', () => {
    assert.ok(body.indexOf('window.history.pushState(') >= 0 && body.indexOf('window.history.pushState(') < body.indexOf('control.click()'));
  });
  it('the suite signs out through it', () => {
    assert.match(code('e2e/roles/suite.ts'), /await logoutAndAssertCleared\(page,/);
  });
});

describe('one sign-in per principal per run, and a TOTP window only when it was spent', () => {
  it('a role reuses the session its worker established unless the journey signs in itself', () => {
    for (const role of ['default', 'admin', 'teacher', 'parent', 'student', 'finance'] as const) {
      assert.equal(usesSharedSession(role, false), true, `${role} reuses the worker session`);
      assert.equal(usesSharedSession(role, true), false, `${role} signs in fresh when the journey says so`);
    }
  });
  it('the principals whose journeys elevate always sign in fresh, so no elevation carries', () => {
    assert.deepEqual([...FRESH_SIGN_IN_PRINCIPALS].sort(), ['operator', 'stepup']);
    for (const role of FRESH_SIGN_IN_PRINCIPALS) {
      assert.equal(usesSharedSession(role, false), false, `${role} never reuses a session`);
    }
  });
  it('a known-unspent 30 s step is used at once; a spent or unknown one waits exactly one window', () => {
    const now = 100 * 30_000 + 1_000;
    assert.equal(nextUnspentStep(now, undefined), 101, 'no memory in this process (e.g. a restarted worker): the live window may be spent, so the next one');
    assert.equal(nextUnspentStep(now, 99), 100, 'the last code came from an older window: use the live one');
    assert.equal(nextUnspentStep(now, 100), 101, 'the live window was already spent: the next one');
    assert.equal(nextUnspentStep(now + 30_000, 100), 101, 'the next window is reached without a fixed sleep');
  });
  it('a journey that ends its own session signs in fresh and drops that session', () => {
    assert.match(code('e2e/auth.spec.ts'), /authenticatedTest\.use\(\{ freshSignIn: true \}\)/);
    const mfa = code('e2e/auth-mfa-totp.spec.ts');
    assert.match(mfa, /test\.use\(\{ freshSignIn: true \}\)/);
    assert.match(mfa, /forgetSession\('admin'\)/);
    assert.match(code('e2e/list-a-sessions.ts'), /forgetSession\('teacher'\)/);
  });
  it('list A signs the shared administrator in no more often than its budget allows', () => {
    // The backend charges a durable password-login budget per SUBMITTED identifier (FR-002/FR-006: 5 per
    // 900 s) and Playwright starts a fresh worker process — hence a fresh browser and a fresh sign-in — for
    // every spec file. A list A run therefore spends one administrator sign-in per spec file that uses the
    // administrator, never one per journey, so the count is what has to stay inside the budget.
    const listA = readdirSync(e2eDir).filter((name) => /^list-a-.*\.spec\.ts$/.test(name));
    const signsAdminIn = listA.filter((name) => /adminPage|adminSeparatePage/.test(code(`e2e/${name}`)));
    assert.ok(
      signsAdminIn.length <= 3,
      `at most three list A spec files sign the shared administrator in; found ${signsAdminIn.length}: ${signsAdminIn.join(', ')}`,
    );
  });
  it('the school-administrator platform boundary keeps both principals in separate contexts', () => {
    const learners = code('e2e/list-a-learners.spec.ts');
    const boundary = learners.slice(learners.indexOf("declareListAJourney('role boundary school administrator'"));
    assert.match(boundary, /adminSeparatePage: page/);
    assert.match(boundary, /teacherPage/);
    assert.doesNotMatch(boundary, /\badminPage: page/);
  });
  it('the reused state is the worker memory plus a storage-state file under the Playwright output dir only', () => {
    // A failed test replaces the worker, so memory alone re-signed the principal in after every failure (third
    // staging run: nine full-school-ops-b journeys starved). The kept state therefore also lives in one file per
    // spec file and principal, under the run's output directory (git-ignored, emptied at every run start).
    const fixture = code('e2e/auth.fixture.ts');
    assert.doesNotMatch(fixture, /storageState|writeFileSync|appendFileSync/, 'the fixture writes no file itself');
    assert.match(fixture, /const sessionBook = createSessionBook<SessionCookie>\(\)/);
    const store = code('e2e/session-state.ts');
    assert.match(store, /join\(testInfo\.project\.outputDir, '\.auth', spec, `\$\{principal\}\.json`\)/);
    assert.match(store, /context\.storageState\(\{ path \}\)/);
    assert.match(store, /chmodSync\(path, 0o600\)/);
    assert.doesNotMatch(store, /writeFileSync|appendFileSync|console\./, 'only Playwright writes the state; nothing prints it');
    assert.equal((store.match(/storageState\(/g) ?? []).length, 1, 'one write site, to the output-dir path');
  });
  it('a read-only describe may share a fresh-sign-in principal, but a journey that signs in fresh never shares', () => {
    for (const role of FRESH_SIGN_IN_PRINCIPALS) {
      assert.equal(usesSharedSession(role, false, true), true, `${role} shares inside a read-only describe`);
      assert.equal(usesSharedSession(role, true, true), false, `${role} signing in fresh never shares`);
    }
  });
});
