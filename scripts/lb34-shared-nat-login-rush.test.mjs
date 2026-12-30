// node:test for scripts/lb34-shared-nat-login-rush.mjs: argument parsing, the local-host rule,
// seed key-name handling, refusal classification and the per-ceiling result lines. No network.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  budgetCodeOf,
  checkBaseUrl,
  classify,
  HELP,
  IDENTIFIER_ALLOWANCE,
  LOGIN_BUDGET_CODE,
  LOGIN_PATH,
  parseArgs,
  resolveAccounts,
  rushLines,
  seedAccountNames,
  stuffingLines,
} from './lb34-shared-nat-login-rush.mjs';

const SCRIPT = fileURLToPath(new URL('./lb34-shared-nat-login-rush.mjs', import.meta.url));

describe('parseArgs', () => {
  it('defaults to the rush run model (150 staff, 10 minutes)', () => {
    const options = parseArgs([]);
    assert.equal(options.mode, 'rush');
    assert.equal(options.staff, 150);
    assert.equal(options.windowMinutes, 10);
    assert.equal(options.guesses, 1000);
    assert.equal(options.help, false);
  });

  it('reads --help without requiring anything else', () => {
    assert.equal(parseArgs(['--help']).help, true);
  });

  it('rejects an unknown flag', () => {
    assert.throws(() => parseArgs(['--nope']), /unknown argument: --nope/);
  });

  it('rejects a mode other than rush or stuffing', () => {
    assert.throws(() => parseArgs(['--mode', 'burst']), /--mode must be rush or stuffing/);
  });

  it('rejects a flag with no value', () => {
    assert.throws(() => parseArgs(['--staff']), /--staff needs a value/);
    assert.throws(() => parseArgs(['--mode', '--plan']), /--mode needs a value/);
  });

  it('rejects zero, negative, fractional and non-numeric counts', () => {
    for (const raw of ['0', '-3', '2.5', 'many']) {
      assert.throws(() => parseArgs(['--staff', raw]), /--staff must be a positive integer/);
    }
    assert.throws(() => parseArgs(['--guesses', '0']), /--guesses must be a positive integer/);
    assert.throws(
      () => parseArgs(['--window-minutes', '-1']),
      /--window-minutes must be a positive integer/
    );
  });
});

describe('checkBaseUrl (local hosts only)', () => {
  it('accepts a .localhost name and 127.0.0.1, returning the origin', () => {
    assert.equal(checkBaseUrl('http://api.localhost:3000'), 'http://api.localhost:3000');
    assert.equal(checkBaseUrl('http://127.0.0.1:3000/some/path/'), 'http://127.0.0.1:3000');
    assert.equal(
      checkBaseUrl('https://backend.staging.localhost'),
      'https://backend.staging.localhost'
    );
  });

  it('refuses the production backend host', () => {
    assert.throws(
      () => checkBaseUrl('https://brightpath-backend-delta.vercel.app'),
      /must be a \.localhost name or 127\.0\.0\.1/
    );
  });

  it('refuses a bare localhost, look-alike suffixes, userinfo tricks and IPv6 loopback', () => {
    for (const raw of [
      'http://localhost:3000',
      'http://127.0.0.1.example.com',
      'http://evil.localhost.example.com',
      'https://127.0.0.1@evil.example.com',
      'http://[::1]:3000',
      'http://127.0.0.2:3000',
    ]) {
      assert.throws(() => checkBaseUrl(raw), /must be a \.localhost name or 127\.0\.0\.1/, raw);
    }
  });

  it('refuses a missing, malformed or non-http(s) URL', () => {
    assert.throws(() => checkBaseUrl(undefined), /LB34_BASE_URL is required/);
    assert.throws(() => checkBaseUrl('not a url'), /is not a valid URL/);
    assert.throws(() => checkBaseUrl('ftp://127.0.0.1'), /must use http or https/);
  });
});

describe('seedAccountNames and resolveAccounts (names only, values read at run time)', () => {
  it('accepts environment key names and trims blanks', () => {
    assert.deepEqual(seedAccountNames(' LB34_STAFF_1, LB34_STAFF_2 ,'), [
      'LB34_STAFF_1',
      'LB34_STAFF_2',
    ]);
  });

  it('refuses an entry that is not an environment key name, without echoing it', () => {
    assert.throws(
      () => seedAccountNames('LB34_STAFF_1,staff@school.example'),
      /entry 2 is not an environment key name/
    );
    try {
      seedAccountNames('lowercase_name');
      assert.fail('expected a throw');
    } catch (error) {
      assert.ok(!String(error.message).includes('lowercase_name'));
    }
  });

  it('refuses a duplicate name and a missing list', () => {
    assert.throws(() => seedAccountNames('LB34_STAFF_1,LB34_STAFF_1'), /lists a name twice/);
    assert.throws(() => seedAccountNames(undefined), /LB34_SEED_ENV_NAMES is required/);
  });

  it('reads the values named by the list and refuses too few names', () => {
    const env = { LB34_STAFF_1: 'a@school.example', LB34_STAFF_2: 'b@school.example' };
    assert.deepEqual(resolveAccounts(['LB34_STAFF_1', 'LB34_STAFF_2'], env, 2), [
      'a@school.example',
      'b@school.example',
    ]);
    assert.throws(() => resolveAccounts(['LB34_STAFF_1'], env, 2), /lists 1 names; 2 are needed/);
  });

  it('refuses an unset or non-email value without printing it', () => {
    const env = { LB34_STAFF_1: 'not-an-email-SECRETVALUE' };
    try {
      resolveAccounts(['LB34_STAFF_1'], env, 1);
      assert.fail('expected a throw');
    } catch (error) {
      assert.match(error.message, /seed key 1 is unset or is not an email address/);
      assert.ok(!error.message.includes('SECRETVALUE'));
    }
    assert.throws(() => resolveAccounts(['LB34_MISSING'], {}, 1), /seed key 1 is unset/);
  });
});

describe('classify (login-budget refusals are separate from pre-gate or generic 429s)', () => {
  it('counts 401 and 200 as reaching the credential check', () => {
    assert.equal(classify(401, undefined), 'reached_credential_check');
    assert.equal(classify(200, undefined), 'reached_credential_check');
  });

  it('classifies a 429 with the login-budget code as a login-budget refusal', () => {
    assert.equal(classify(429, LOGIN_BUDGET_CODE), 'refused_login_budget');
  });

  it('classifies any other 429 as pre-gate or generic, never as a login-budget refusal', () => {
    assert.equal(classify(429, 'TOO_MANY_REQUESTS'), 'refused_pregate_or_generic');
    assert.equal(classify(429, undefined), 'refused_pregate_or_generic');
  });

  it('classifies other statuses by number', () => {
    assert.equal(classify(500, undefined), 'other_500');
  });
});

describe('result lines (one per ceiling, PASS only when no refusal of that kind)', () => {
  const meta = { source: 'office-nat', staff: 3, windowMinutes: 10 };

  it('rush: prints a pre-gate-or-generic line and a login-budget line, each PASS with no refusals', () => {
    const lines = rushLines(
      [
        { outcome: 'reached_credential_check' },
        { outcome: 'reached_credential_check' },
        { outcome: 'reached_credential_check' },
      ],
      meta
    );
    assert.equal(lines.length, 2);
    assert.ok(lines[0].startsWith('LB34 ceiling=pregate-or-generic-throttle '));
    assert.ok(lines[1].startsWith('LB34 ceiling=login-budget '));
    assert.ok(lines.every((line) => line.endsWith('result=PASS')));
  });

  it('rush: a login-budget refusal fails only the login-budget ceiling', () => {
    const lines = rushLines(
      [{ outcome: 'reached_credential_check' }, { outcome: 'refused_login_budget' }],
      meta
    );
    assert.ok(lines[0].endsWith('refused=0 result=PASS'));
    assert.ok(lines[1].includes('refused=1 result=FAIL'));
  });

  it('rush: a throttle 429 fails only the pre-gate-or-generic ceiling', () => {
    const lines = rushLines(
      [{ outcome: 'reached_credential_check' }, { outcome: 'refused_pregate_or_generic' }],
      meta
    );
    assert.ok(lines[0].includes('refused=1 result=FAIL'));
    assert.ok(lines[1].endsWith('refused=0 result=PASS'));
  });

  it('rush: a wrong address (only 404s) is INCONCLUSIVE on both ceilings, never PASS', () => {
    const lines = rushLines([{ outcome: 'other_404' }, { outcome: 'other_404' }], meta);
    assert.ok(lines.every((line) => line.includes('other=2 reason=unexpected_responses ')));
    assert.ok(lines.every((line) => line.endsWith('refused=0 result=INCONCLUSIVE')));
  });

  it('rush: one 500 or network error among good answers is INCONCLUSIVE', () => {
    for (const bad of ['other_500', 'other_network_error']) {
      const lines = rushLines([{ outcome: 'reached_credential_check' }, { outcome: bad }], meta);
      assert.ok(
        lines.every((line) => line.endsWith('result=INCONCLUSIVE')),
        bad
      );
    }
  });

  it('rush: refusals with no attempt reaching the credential check fail that ceiling and leave the other INCONCLUSIVE', () => {
    const lines = rushLines([{ outcome: 'refused_pregate_or_generic' }], meta);
    assert.ok(lines[0].includes('refused=1 result=FAIL'));
    assert.ok(lines[1].includes('reason=no_attempt_reached_credential_check '));
    assert.ok(lines[1].endsWith('refused=0 result=INCONCLUSIVE'));
  });

  it('stuffing: only 404s or 500s is INCONCLUSIVE although zero guesses reached the credential check', () => {
    for (const bad of ['other_404', 'other_500']) {
      const results = Array.from({ length: 20 }, () => ({ outcome: bad }));
      const [line] = stuffingLines(results, { source: 'office-nat' });
      assert.ok(line.includes('reached_credential_check=0 '), bad);
      assert.ok(line.includes('other=20 reason=unexpected_responses '), bad);
      assert.ok(line.endsWith('result=INCONCLUSIVE'), bad);
    }
  });

  it('stuffing: guesses stopped by something other than the login budget are INCONCLUSIVE', () => {
    const results = [
      { outcome: 'reached_credential_check' },
      ...Array.from({ length: 10 }, () => ({ outcome: 'refused_pregate_or_generic' })),
    ];
    const [line] = stuffingLines(results, { source: 'office-nat' });
    assert.ok(line.includes('reason=no_attributable_budget_refusal '));
    assert.ok(line.endsWith('result=INCONCLUSIVE'));
  });

  it('stuffing: a budget already spent (every guess refused, none reached) is INCONCLUSIVE', () => {
    const results = Array.from({ length: 10 }, () => ({ outcome: 'refused_login_budget' }));
    const [line] = stuffingLines(results, { source: 'office-nat' });
    assert.ok(line.includes('reason=no_attempt_reached_credential_check '));
    assert.ok(line.endsWith('result=INCONCLUSIVE'));
  });

  it('stuffing: PASS when the reaching count is at or under the identifier allowance', () => {
    const results = [
      ...Array.from({ length: IDENTIFIER_ALLOWANCE }, () => ({
        outcome: 'reached_credential_check',
      })),
      ...Array.from({ length: 10 }, () => ({ outcome: 'refused_login_budget' })),
    ];
    const [line] = stuffingLines(results, { source: 'office-nat' });
    assert.ok(line.includes(`reached_credential_check=${IDENTIFIER_ALLOWANCE}`));
    assert.ok(line.endsWith('result=PASS'));
  });

  it('stuffing: FAIL when one guess more than the allowance reaches the credential check', () => {
    const results = Array.from({ length: IDENTIFIER_ALLOWANCE + 1 }, () => ({
      outcome: 'reached_credential_check',
    }));
    const [line] = stuffingLines(results, { source: 'office-nat' });
    assert.ok(line.endsWith('result=FAIL'));
  });
});

describe('the request reaches the real route and reads the real error envelope', () => {
  const repoFile = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

  it('LOGIN_PATH is the global prefix + controller path + handler path of the backend', () => {
    const prefix = /setGlobalPrefix\('([^']+)'\)/.exec(repoFile('backend/src/app-setup.ts'))?.[1];
    const controller = repoFile('backend/src/auth/bff-web-session.controller.ts');
    const base = /@Controller\('([^']+)'\)/.exec(controller)?.[1];
    assert.ok(prefix && base, 'prefix and controller path must be readable');
    assert.match(controller, /@Post\('login'\)/);
    assert.equal(LOGIN_PATH, `/${prefix}/${base}/login`);
  });

  it('reads the budget code from error.code of the backend error envelope', () => {
    const envelope = JSON.stringify({
      success: false,
      data: null,
      error: { code: LOGIN_BUDGET_CODE, message: 'Too many attempts' },
    });
    assert.equal(budgetCodeOf(envelope), LOGIN_BUDGET_CODE);
    assert.equal(classify(429, budgetCodeOf(envelope)), 'refused_login_budget');
  });

  it('a 429 with another envelope code, no code, or a non-JSON body is not a login-budget refusal', () => {
    const generic = JSON.stringify({ success: false, error: { code: 'RATE_LIMITED' } });
    assert.equal(classify(429, budgetCodeOf(generic)), 'refused_pregate_or_generic');
    assert.equal(budgetCodeOf('{"success":false,"error":{}}'), undefined);
    assert.equal(budgetCodeOf('<html>Too Many Requests</html>'), undefined);
    assert.equal(classify(429, budgetCodeOf('')), 'refused_pregate_or_generic');
  });
});

describe('command line', () => {
  it('--help prints the usage text and exits 0', () => {
    const result = spawnSync(process.execPath, [SCRIPT, '--help'], { encoding: 'utf8' });
    assert.equal(result.status, 0);
    assert.equal(result.stdout, HELP);
    assert.match(result.stdout, /Usage:/);
  });

  it('refuses a production host with exit 2 before reading any seed value', () => {
    const result = spawnSync(process.execPath, [SCRIPT, '--mode', 'rush', '--staff', '1'], {
      encoding: 'utf8',
      env: {
        PATH: process.env.PATH,
        LB34_BASE_URL: 'https://brightpath-backend-delta.vercel.app',
        LB34_ORIGIN: 'https://portal.localhost',
        LB34_SEED_ENV_NAMES: 'LB34_STAFF_1',
        LB34_CONFIRM_RUN: '1',
      },
    });
    assert.equal(result.status, 2);
    assert.match(
      result.stderr,
      /lb34: LB34_BASE_URL host must be a \.localhost name or 127\.0\.0\.1/
    );
  });

  it('plan mode prints a rush plan from names only and exits 0', () => {
    const result = spawnSync(
      process.execPath,
      [SCRIPT, '--mode', 'rush', '--staff', '2', '--plan'],
      {
        encoding: 'utf8',
        env: { PATH: process.env.PATH, LB34_SEED_ENV_NAMES: 'LB34_STAFF_1,LB34_STAFF_2' },
      }
    );
    assert.equal(result.status, 0);
    assert.match(result.stdout, /^LB34 plan mode=rush staff=2 window_minutes=10 /);
  });
});
