import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

/**
 * Static guard over e2e/security.spec.ts.
 *
 * Playwright specs cannot be executed in a plain unit run — they need a
 * browser and a served app — so nothing at unit level could previously tell
 * whether the security suite still *asserted* anything. That gap is how the
 * CSRF/auth-bypass test came to `continue` past every unreachable-API probe:
 * it reported PASS on the production-deploy path having executed zero
 * expect() calls, and no cheap check existed to notice.
 *
 * These assertions read the spec as text and enforce the two shapes that make
 * its results trustworthy:
 *
 *  1. Every test that probes the API with `.catch(() => null)` routes the
 *     result through requireApi() BEFORE it asserts, so an unreachable API
 *     produces NOT VERIFIED (or a hard failure under E2E_REQUIRE_API) rather
 *     than a silent green.
 *  2. Header checks assert the header EXISTS before checking its value, so
 *     deleting a security header cannot leave the test passing.
 *  3. Form-backed controls require the real /auth inputs and submit action;
 *     a missing form is a failure, never an optional no-op followed by a
 *     global assertion that happens to remain false.
 */

const specPath = join(dirname(fileURLToPath(import.meta.url)), 'security.spec.ts');
/**
 * Analyse code, not prose. The spec's own comments quote the very patterns
 * these checks look for ("never reaching their expect()", "the old form only
 * checked `if (xContentType)`"), so leaving comments in the text under
 * analysis makes the guard fire on explanations of the bug rather than on the
 * bug. Block comments go entirely; only whole-line `//` comments are removed,
 * because a trailing-`//` rule would also chew through the `https://` and
 * `;//` payload strings this suite deliberately contains.
 */
function withoutComments(text: string): string {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter((line) => !line.trimStart().startsWith('//'))
    .join('\n');
}

const source = withoutComments(readFileSync(specPath, 'utf8'));

/** Split the spec into one chunk per `test(...)` declaration. */
function testBlocks(text = source): { title: string; body: string }[] {
  const starts = [...text.matchAll(/^\s*test\(\s*[`'"]([^`'"]*)/gm)];
  return starts.map((match, index) => {
    const from = match.index ?? 0;
    const to = starts[index + 1]?.index ?? text.length;
    return { title: match[1], body: text.slice(from, to) };
  });
}

/** Blocks that reach for the backend and tolerate it being down. */
function apiProbeBlocks(): { title: string; body: string }[] {
  return testBlocks().filter((block) => block.body.includes('.catch(() => null)'));
}

function assertAuthSecurityContract(text: string): void {
  assert.doesNotMatch(
    text,
    /fillIfVisible|\.isVisible\([^)]*\)\s*\)\s*\{/,
    'auth security controls must not turn missing inputs into an optional green path'
  );

  const helperStart = text.indexOf('async function requireAuthForm');
  const helperEnd = text.indexOf("test.describe('XSS Prevention'", helperStart);
  assert.ok(helperStart >= 0 && helperEnd > helperStart, 'required auth-form helper is absent');
  const helper = text.slice(helperStart, helperEnd);
  assert.match(helper, /page\.goto\(`\$\{APP_URL\}\/auth`/);
  assert.match(helper, /expect\(page\)\.toHaveURL\(\/\\\/auth/);
  assert.match(helper, /locator\('#email-login'\)/);
  assert.match(helper, /locator\('#password'\)/);
  assert.match(helper, /getByRole\('button', \{ name: \/\^sign in\$\/i \}\)/);
  for (const control of ['emailInput', 'passwordInput', 'submitButton']) {
    assert.match(
      helper,
      new RegExp(`await expect\\(${control}\\)\\.toBeVisible\\(\\)`),
      `${control} is no longer a mandatory visible /auth precondition`
    );
  }
  assert.match(helper, /expect\(emailInput\)\.toHaveAccessibleName\('Email'\)/);
  assert.match(helper, /expect\(passwordInput\)\.toHaveAccessibleName\('Password'\)/);

  const submissionStart = text.indexOf('async function submitRejectedAuthForm');
  const submissionEnd = text.indexOf("test.describe('XSS Prevention'", submissionStart);
  assert.ok(
    submissionStart >= 0 && submissionEnd > submissionStart,
    'deterministic rejected-auth submission helper is absent'
  );
  const submission = text.slice(submissionStart, submissionEnd);
  for (const required of [
    /await page\.route\(AUTH_TOKEN_REQUEST/,
    /await requireAuthForm\(page\)/,
    /await emailInput\.fill\(email\)/,
    /await passwordInput\.fill\(password\)/,
    /await expect\(emailInput\)\.toHaveValue\(email\)/,
    /page\.waitForRequest\(AUTH_TOKEN_REQUEST\)/,
    /await submitButton\.click\(\)/,
    /request\.postDataJSON\(\)/,
    /expect\(interceptedRequests\)\.toBe\(1\)/,
    /getByText\(GENERIC_LOGIN_ERROR, \{ exact: true \}\)/,
    /getByText\(REVEALING_PROVIDER_ERROR, \{ exact: false \}\)\)\.toHaveCount\(0\)/,
  ]) {
    assert.match(submission, required, `rejected-auth submission contract lost ${required}`);
  }

  const xss = testBlocks(text).find((block) =>
    block.title.startsWith('Auth submission treats XSS vector as inert input:')
  );
  assert.ok(xss, 'the real-input XSS test is absent');
  assert.match(xss.body, /await submitRejectedAuthForm\([\s\S]*?payload/);
  assert.match(xss.body, /await expect\(emailInput\)\.toHaveValue\(payload\)/);
  assert.match(xss.body, /expect\(xssTriggered[\s\S]*?\)\.toBe\(false\)/);

  const login = testBlocks(text).find(
    (block) =>
      block.title ===
      'Generic invalid-credentials response does not reveal whether an account exists'
  );
  assert.ok(login, 'the form-submission enumeration test is absent');
  assert.match(
    login.body,
    /await submitRejectedAuthForm\(page, submittedEmail, submittedPassword\)/
  );
  assert.match(login.body, /USER_ENUMERATION_PHRASES/);
}

describe('security.spec.ts asserts what it claims to assert', () => {
  it('requireApi returns live responses and fails directly when API coverage is required', async () => {
    const prior = process.env.E2E_REQUIRE_API;
    process.env.E2E_REQUIRE_API = 'true';
    try {
      // A query gives this proof its own module instance, so API_REQUIRED is
      // derived from the environment set above rather than an earlier import.
      const helperUrl = new URL('./require-api.ts', import.meta.url);
      helperUrl.searchParams.set('contract', 'required');
      const helper = (await import(helperUrl.href)) as typeof import('./require-api');
      const liveResponse = {} as Parameters<typeof helper.requireApi>[0];
      assert.equal(helper.requireApi(liveResponse, 'live sentinel'), true);
      assert.throws(
        () => helper.requireApi(null, 'required sentinel'),
        /required sentinel: API unreachable and E2E_REQUIRE_API=true.*refusing to report success/s
      );
    } finally {
      if (prior === undefined) delete process.env.E2E_REQUIRE_API;
      else process.env.E2E_REQUIRE_API = prior;
    }
  });

  it('finds the API-probing tests it is meant to guard', () => {
    // A rename or refactor that empties this list would make every assertion
    // below vacuously true — the exact failure mode being guarded against.
    assert.ok(
      apiProbeBlocks().length >= 5,
      `expected at least 5 API-probing tests in ${specPath}, found ${apiProbeBlocks().length}`
    );
  });

  it('never skips an unreachable-API probe with a bare continue/return', () => {
    // `if (!response) continue;` inside the CSRF endpoint loop skipped all
    // four auth-bypass assertions whenever API_URL was closed, which is the
    // default in CI.
    const bareGuard = /if\s*\(\s*!\s*response\s*\)\s*(?:\{[^}]*\})?\s*(?:continue|return)\s*;/;
    assert.equal(
      bareGuard.test(source),
      false,
      'an unreachable API is being swallowed by a bare continue/return; use requireApi() so the result reads NOT VERIFIED'
    );
  });

  it('guards every API probe with requireApi before it asserts', () => {
    for (const { title, body } of apiProbeBlocks()) {
      const guardAt = body.indexOf('requireApi(');
      assert.notEqual(
        guardAt,
        -1,
        `"${title}" probes the API but never calls requireApi() — it will report PASS with no assertion when the API is down`
      );

      const firstAssertion = body.indexOf('expect(');
      if (firstAssertion !== -1) {
        assert.ok(
          guardAt < firstAssertion,
          `"${title}" asserts before its requireApi() guard runs`
        );
      }
    }
  });

  /**
   * Every workflow that RUNS the e2e suite must wire E2E_REQUIRE_API, so the
   * owner can turn the security probes fail-closed by setting one repository
   * variable instead of editing YAML in several places.
   *
   * This is a STRUCTURAL check on purpose. The thing it replaces was a prose
   * cross-reference in deploy-production.yml — "ci-comprehensive.yml's `e2e`
   * job ... starts the backend and sets E2E_REQUIRE_API=true, and which blocks
   * main pushes" — which was false in every clause, while that job's own
   * comment said the opposite. A comment about another file cannot be enforced;
   * a wiring requirement can.
   */
  it('every workflow that runs the e2e suite wires E2E_REQUIRE_API', () => {
    const workflowDir = join(
      dirname(fileURLToPath(import.meta.url)),
      '..',
      '..',
      '..',
      '.github',
      'workflows'
    );
    const files = readdirSync(workflowDir).filter((f) => /\.ya?ml$/.test(f));
    assert.ok(
      files.length >= 3,
      `scanned only ${files.length} workflow files — an empty walk must not read as clean`
    );

    const unwired: string[] = [];
    let runners = 0;
    for (const file of files) {
      const text = readFileSync(join(workflowDir, file), 'utf8');
      const code = text
        .split('\n')
        .filter((l) => !l.trim().startsWith('#'))
        .join('\n');
      // Only the PORTAL Playwright suite consumes require-api.ts. e2e-tests.yml
      // runs the backend's jest e2e and marketing-ci.yml runs the marketing
      // suite; neither has these probes, and `test:e2e:offline` is the
      // service-worker suite, which makes no API calls at all.
      if (!/@brightpath\/portal\s+test:e2e(?![:\w])/.test(code)) continue;
      runners += 1;
      if (!/E2E_REQUIRE_API\s*:/.test(code)) unwired.push(file);
    }

    assert.ok(runners >= 1, 'no workflow runs test:e2e any more — the probes are gone entirely');
    assert.deepEqual(
      unwired,
      [],
      `these workflows run the e2e security probes without wiring E2E_REQUIRE_API, ` +
        `so the probes can only ever skip: ${unwired.join(', ')}`
    );
  });

  /**
   * `process.env.X ?? default` is wrong for anything CI supplies.
   *
   * A GitHub `${{ vars.SOMETHING }}` for an UNSET repository variable expands
   * to the EMPTY STRING, and `'' ?? default` is `''`. Wiring API_URL that way
   * turned every absolute API probe into a request relative to playwright's
   * baseURL — the Vite dev server — which answers the SPA html with 200, so
   * requireApi() saw a truthy response and ran the security assertions against
   * the wrong server instead of reporting NOT VERIFIED.
   */
  it('e2e specs use || for env defaults, so a blank CI variable is absence', () => {
    const dir = dirname(fileURLToPath(import.meta.url));
    const specs = readdirSync(dir).filter((f) => /\.(spec|fixture)\.ts$/.test(f));
    assert.ok(
      specs.length >= 2,
      `scanned only ${specs.length} e2e specs — an empty walk must not read as clean`
    );

    const offenders: string[] = [];
    for (const file of specs) {
      const text = readFileSync(join(dir, file), 'utf8');
      text.split('\n').forEach((line, i) => {
        if (/process\.env\.\w+\s*\?\?/.test(line)) {
          offenders.push(`${file}:${i + 1}: ${line.trim()}`);
        }
      });
    }
    assert.deepEqual(
      offenders,
      [],
      `use || rather than ?? for an env default — an unset CI variable is '' , not undefined:\n  ${offenders.join('\n  ')}`
    );
  });

  it('requires the X-Content-Type-Options header to exist, not merely to be correct when present', () => {
    const block = testBlocks().find((candidate) =>
      candidate.body.includes("headers['x-content-type-options']")
    );
    assert.ok(block, 'no test reads the x-content-type-options header any more');

    assert.equal(
      /if\s*\(\s*xContentType\s*\)/.test(block.body),
      false,
      'the nosniff assertion is conditional on the header being present, so removing the header cannot fail the test'
    );
    assert.match(
      block.body,
      /x-content-type-options[\s\S]{0,400}?toBeTruthy\(\)/,
      'the test must assert the header exists before checking that it says nosniff'
    );
  });

  it('requires all form-backed security checks to interact with the real auth controls', () => {
    assertAuthSecurityContract(source);
  });

  it('rejects optional-input, blank-auth, and synthetic-login mutations', () => {
    const mutations: ReadonlyArray<readonly [string, string]> = [
      ['await expect(emailInput).toBeVisible();', 'void emailInput;'],
      ["await expect(emailInput).toHaveAccessibleName('Email');", 'void emailInput;'],
      ["await expect(passwordInput).toHaveAccessibleName('Password');", 'void passwordInput;'],
      ['await page.route(AUTH_TOKEN_REQUEST', 'await page.route(/never-matches/'],
      ['await emailInput.fill(email);', 'void email;'],
      ['page.waitForRequest(AUTH_TOKEN_REQUEST)', 'Promise.resolve({})'],
      ['await submitButton.click();', 'void submitButton;'],
      ['expect(request.postDataJSON()).toMatchObject({', 'expect({}).toMatchObject({'],
      [
        'page.getByText(GENERIC_LOGIN_ERROR, { exact: true })',
        "page.getByText('provider detail', { exact: true })",
      ],
      [
        'page.getByText(REVEALING_PROVIDER_ERROR, { exact: false })).toHaveCount(0)',
        'page.getByText(REVEALING_PROVIDER_ERROR, { exact: false })).toHaveCount(1)',
      ],
      [
        "const { emailInput } = await submitRejectedAuthForm(page, payload, 'XssProbePassword123!');",
        "const emailInput = page.locator('input'); void payload;",
      ],
      ['await expect(emailInput).toHaveValue(payload);', 'expect(true).toBe(true);'],
      [
        'await submitRejectedAuthForm(page, submittedEmail, submittedPassword);',
        'await Promise.resolve();',
      ],
    ];
    for (const [target, replacement] of mutations) {
      assert.ok(source.includes(target), `mutation target is absent: ${target}`);
      assert.throws(
        () => assertAuthSecurityContract(source.replace(target, replacement)),
        `auth security contract accepted mutation: ${target}`
      );
    }
  });
});
