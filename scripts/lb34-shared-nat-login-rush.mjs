#!/usr/bin/env node
// LB-34 measurement for password sign-in behind one school address (SECURITY_SPEC 1.2,
// INV-SEC-080). NOT RUN by the worker: the CTO decides when it runs. It sends no credentials
// of its own; every attempt uses a fresh random password, so a 401 or 200 means the attempt
// reached the credential check, and a 429 means a budget refused it before the provider call.
//
// Run model and pass criteria come from docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md,
// decision D3-SESSION-NAT-BUDGETS:
//   rush:     150 staff on one shared address, all signing in within 10 minutes;
//             pass = no legitimate login refused (zero 429 in the burst).
//   stuffing: 1,000 guesses against one account; pass = the per-identifier allowance stops it
//             (guesses that reach the credential check are at most the allowance).
//
// Refusals are classified from the response only. A 429 whose error code (error.code in the
// backend's error envelope) is AUTH.CEREMONY.BUDGET_EXHAUSTED is a login-budget refusal. Any
// other 429 is a pre-gate or generic-throttle refusal; the response cannot tell those two apart,
// so read the server log.
//
// A run proves nothing unless it measured the sign-in route. Any answer other than 200, 401 or
// 429 (a 404 from a wrong address, a 500, a network error), or a run in which no attempt reached
// the credential check, makes the result INCONCLUSIVE, never PASS.
//
// Accounts come only from the names listed in LB34_SEED_ENV_NAMES (names of environment
// variables the staging seed defines). Values are read at run time and never printed.
// Run with --help for usage.
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';

// Global prefix api/v1 (backend/src/app-setup.ts) + @Controller('auth/web-session') + @Post('login').
export const LOGIN_PATH = '/api/v1/auth/web-session/login';
export const LOGIN_BUDGET_CODE = 'AUTH.CEREMONY.BUDGET_EXHAUSTED';
export const RUSH_STAFF = 150;
export const RUSH_WINDOW_MINUTES = 10;
export const STUFFING_GUESSES = 1000;
export const IDENTIFIER_ALLOWANCE = 5; // AUTH_PASSWORD_LOGIN_IDENTIFIER_LIMIT planning value (5 per 900 s)
const CONCURRENCY = 5;
const ENV_NAME = /^[A-Z][A-Z0-9_]{2,63}$/;

export const HELP = `lb34-shared-nat-login-rush.mjs: LB-34 measurement for password sign-in behind one school address.

Usage:
  node scripts/lb34-shared-nat-login-rush.mjs --help
  LB34_SEED_ENV_NAMES=NAME1,NAME2,... node scripts/lb34-shared-nat-login-rush.mjs --mode rush --plan
  LB34_BASE_URL=http://<host>.localhost:<port> LB34_ORIGIN=<origin> \\
  LB34_SEED_ENV_NAMES=NAME1,NAME2,... LB34_CONFIRM_RUN=1 \\
  node scripts/lb34-shared-nat-login-rush.mjs --mode rush|stuffing

Options:
  --help                 print this text and exit 0
  --mode rush|stuffing   rush: --staff accounts within --window-minutes (default 150 in 10).
                         stuffing: --guesses attempts against the first account (default 1000).
  --plan                 print the schedule without sending any request
  --staff N              positive integer, rush only (default 150)
  --window-minutes M     positive integer, rush only (default 10)
  --guesses N            positive integer, stuffing only (default 1000)

Environment:
  LB34_BASE_URL          backend base URL. The host must be a .localhost name or 127.0.0.1;
                         every other host is refused.
  LB34_ORIGIN            Origin header value to send (the portal origin)
  LB34_SEED_ENV_NAMES    comma-separated NAMES of environment variables that hold staff emails
                         (defined by the staging seed). Only these names are read; values are
                         never printed.
  LB34_CONFIRM_RUN=1     required before any request is sent
  LB34_SOURCE_LABEL      label printed on each result line (default: unlabelled)

Output: one line per ceiling, each starting with "LB34 ceiling=" and ending with result=PASS,
result=FAIL or result=INCONCLUSIVE (the run did not measure the sign-in route; the line carries
reason=). Exit 0 when every ceiling passes, 1 when one fails or is inconclusive, 2 on a usage
or configuration error.
`;

export function parseArgs(argv) {
  const options = {
    help: false,
    mode: 'rush',
    plan: false,
    staff: RUSH_STAFF,
    windowMinutes: RUSH_WINDOW_MINUTES,
    guesses: STUFFING_GUESSES,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    const takeValue = () => {
      const value = argv[i + 1];
      if (value === undefined || value.startsWith('--')) {
        throw new Error(`${flag} needs a value`);
      }
      i += 1;
      return value;
    };
    if (flag === '--help') options.help = true;
    else if (flag === '--plan') options.plan = true;
    else if (flag === '--mode') options.mode = takeValue();
    else if (flag === '--staff') options.staff = positiveInt(flag, takeValue());
    else if (flag === '--window-minutes') {
      options.windowMinutes = positiveInt(flag, takeValue());
    } else if (flag === '--guesses') options.guesses = positiveInt(flag, takeValue());
    else throw new Error(`unknown argument: ${flag}`);
  }
  if (!['rush', 'stuffing'].includes(options.mode)) {
    throw new Error('--mode must be rush or stuffing');
  }
  return options;
}

function positiveInt(flag, raw) {
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1) {
    throw new Error(`${flag} must be a positive integer`);
  }
  return value;
}

/** Returns the origin of an allowed local base URL, or throws. Every other host is refused. */
export function checkBaseUrl(raw) {
  if (!raw) throw new Error('LB34_BASE_URL is required');
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('LB34_BASE_URL is not a valid URL');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('LB34_BASE_URL must use http or https');
  }
  const host = url.hostname;
  if (host !== '127.0.0.1' && !host.endsWith('.localhost')) {
    throw new Error(
      'LB34_BASE_URL host must be a .localhost name or 127.0.0.1; this script refuses every other host'
    );
  }
  return url.origin;
}

/** Parses LB34_SEED_ENV_NAMES. Errors name the entry position only, never its text. */
export function seedAccountNames(raw) {
  if (!raw) {
    throw new Error(
      'LB34_SEED_ENV_NAMES is required (comma-separated names of the staging seed environment variables)'
    );
  }
  const names = raw
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry !== '');
  names.forEach((name, index) => {
    if (!ENV_NAME.test(name)) {
      throw new Error(`LB34_SEED_ENV_NAMES entry ${index + 1} is not an environment key name`);
    }
  });
  if (new Set(names).size !== names.length) {
    throw new Error('LB34_SEED_ENV_NAMES lists a name twice');
  }
  return names;
}

/** Reads the first `count` seed values. Errors name the key position, never the value. */
export function resolveAccounts(names, env, count) {
  if (names.length < count) {
    throw new Error(`LB34_SEED_ENV_NAMES lists ${names.length} names; ${count} are needed`);
  }
  return names.slice(0, count).map((name, index) => {
    const value = env[name];
    if (typeof value !== 'string' || !value.includes('@')) {
      throw new Error(`seed key ${index + 1} is unset or is not an email address`);
    }
    return value.trim();
  });
}

/** Classifies one answer. A 429 is split into login-budget and everything else, which is pre-gate or generic. */
export function classify(status, code) {
  if (status === 401 || status === 200) return 'reached_credential_check';
  if (status === 429) {
    return code === LOGIN_BUDGET_CODE ? 'refused_login_budget' : 'refused_pregate_or_generic';
  }
  return `other_${status}`;
}

/** Reads the domain error code from a response body: error.code in the backend envelope. */
export function budgetCodeOf(text) {
  try {
    const body = JSON.parse(text);
    const code = body?.error?.code ?? body?.code;
    return typeof code === 'string' ? code : undefined;
  } catch {
    return undefined;
  }
}

function countOf(results, outcome) {
  return results.filter((r) => r.outcome === outcome).length;
}

/** Why a run did not measure the sign-in route, or null when it did. */
function notMeasured(results) {
  if (results.some((r) => r.outcome.startsWith('other_'))) return 'unexpected_responses';
  if (countOf(results, 'reached_credential_check') === 0) {
    return 'no_attempt_reached_credential_check';
  }
  return null;
}

/**
 * One line per ceiling for a rush run. A refusal of that kind is FAIL. With no refusal the
 * ceiling is PASS only when the run measured the sign-in route; otherwise INCONCLUSIVE.
 */
export function rushLines(results, meta) {
  const other = results.filter((r) => r.outcome.startsWith('other_')).length;
  const reason = notMeasured(results);
  const base = `mode=rush source=${meta.source} staff=${meta.staff} window_minutes=${meta.windowMinutes} attempts=${results.length} other=${other}${reason ? ` reason=${reason}` : ''}`;
  const throttle = countOf(results, 'refused_pregate_or_generic');
  const login = countOf(results, 'refused_login_budget');
  const verdict = (refused) => {
    if (refused > 0) return 'FAIL';
    return reason ? 'INCONCLUSIVE' : 'PASS';
  };
  return [
    `LB34 ceiling=pregate-or-generic-throttle ${base} refused=${throttle} result=${verdict(throttle)}`,
    `LB34 ceiling=login-budget ${base} refused=${login} result=${verdict(login)}`,
  ];
}

/**
 * One line for the identifier ceiling of a stuffing run. More guesses reaching the credential
 * check than the allowance is FAIL. PASS also needs the run to have measured the route, and,
 * when there were more guesses than the allowance, at least one refusal that carries the
 * login-budget code: otherwise something else stopped the guesses and the allowance is unproven.
 */
export function stuffingLines(results, meta) {
  const reached = countOf(results, 'reached_credential_check');
  const login = countOf(results, 'refused_login_budget');
  const throttle = countOf(results, 'refused_pregate_or_generic');
  const other = results.filter((r) => r.outcome.startsWith('other_')).length;
  let reason = notMeasured(results);
  if (!reason && results.length > IDENTIFIER_ALLOWANCE && login === 0) {
    reason = 'no_attributable_budget_refusal';
  }
  let result = 'PASS';
  if (reached > IDENTIFIER_ALLOWANCE) result = 'FAIL';
  else if (reason) result = 'INCONCLUSIVE';
  return [
    `LB34 ceiling=identifier-allowance mode=stuffing source=${meta.source} guesses=${results.length} reached_credential_check=${reached} allowance=${IDENTIFIER_ALLOWANCE} refused_login_budget=${login} refused_pregate_or_generic=${throttle} other=${other}${reason && result !== 'FAIL' ? ` reason=${reason}` : ''} result=${result}`,
  ];
}

async function attempt(base, origin, email, startedAt) {
  let outcome;
  try {
    const response = await fetch(`${base}${LOGIN_PATH}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin,
        'sec-fetch-site': 'same-origin',
        'sec-fetch-mode': 'cors',
        'sec-fetch-dest': 'empty',
      },
      body: JSON.stringify({ email, password: `lb34-${randomUUID()}` }),
    });
    outcome = classify(response.status, budgetCodeOf(await response.text()));
  } catch {
    // No answer at all: the route was not measured by this attempt.
    outcome = 'other_network_error';
  }
  return { outcome, atSeconds: Math.round((Date.now() - startedAt) / 1000) };
}

/** Runs tasks with at most CONCURRENCY in flight; each task starts at its scheduled offset. */
async function runScheduled(tasks) {
  const results = [];
  let next = 0;
  async function worker() {
    while (next < tasks.length) {
      const task = tasks[next];
      next += 1;
      const wait = task.at - Date.now();
      if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
      results.push(await task.run());
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  return results;
}

export async function run(argv, env) {
  const options = parseArgs(argv);
  if (options.help) {
    process.stdout.write(HELP);
    return 0;
  }
  const names = seedAccountNames(env.LB34_SEED_ENV_NAMES);
  const source = env.LB34_SOURCE_LABEL ?? 'unlabelled';

  if (options.plan) {
    if (options.mode === 'rush') {
      if (names.length < options.staff) {
        throw new Error(
          `LB34_SEED_ENV_NAMES lists ${names.length} names; ${options.staff} are needed`
        );
      }
      const gap = (options.windowMinutes * 60_000) / options.staff;
      process.stdout.write(
        `LB34 plan mode=rush staff=${options.staff} window_minutes=${options.windowMinutes} mean_gap_seconds=${(gap / 1000).toFixed(2)} average_per_minute=${(options.staff / options.windowMinutes).toFixed(1)}\n`
      );
    } else {
      process.stdout.write(
        `LB34 plan mode=stuffing guesses=${options.guesses} accounts_named=${names.length}\n`
      );
    }
    return 0;
  }

  if (env.LB34_CONFIRM_RUN !== '1') {
    throw new Error('set LB34_CONFIRM_RUN=1 before any request is sent');
  }
  const base = checkBaseUrl(env.LB34_BASE_URL);
  const origin = env.LB34_ORIGIN ?? '';
  if (!origin) throw new Error('LB34_ORIGIN is required');

  if (options.mode === 'rush') {
    const emails = resolveAccounts(names, env, options.staff);
    const windowMs = options.windowMinutes * 60_000;
    const gap = windowMs / emails.length;
    const start = Date.now();
    const tasks = emails.map((email, i) => ({
      at: start + i * gap,
      run: () => attempt(base, origin, email, start),
    }));
    const results = await runScheduled(tasks);
    const lines = rushLines(results, {
      source,
      staff: emails.length,
      windowMinutes: options.windowMinutes,
    });
    process.stdout.write(lines.join('\n') + '\n');
    return lines.every((line) => line.endsWith('result=PASS')) ? 0 : 1;
  }

  const [target] = resolveAccounts(names, env, 1);
  const started = Date.now();
  const tasks = Array.from({ length: options.guesses }, () => ({
    at: 0,
    run: () => attempt(base, origin, target, started),
  }));
  const results = await runScheduled(tasks);
  const lines = stuffingLines(results, { source });
  process.stdout.write(lines.join('\n') + '\n');
  return lines.every((line) => line.endsWith('result=PASS')) ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run(process.argv.slice(2), process.env).then(
    (code) => process.exit(code),
    (error) => {
      process.stderr.write(`lb34: ${error.message}\n`);
      process.exit(2);
    }
  );
}
