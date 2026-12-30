#!/usr/bin/env node

import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { EXPECTED_E2E_TESTS } from './portal-e2e-manifest.mjs';

const SECURITY_FILE = 'security.spec.ts';
const PROJECT = 'chromium';
const ID_SEPARATOR = ' › ';

// Gate [32] clears live credentials and disables PWA generation. Pinning the
// current per-file allocation makes a narrowed/substituted suite, an added
// silent skip, or an omitted file fail even when aggregate output looks green.
// b80a69716c moved selfhost-headers.spec.ts to gate [71]'s separate browser
// config and 12-pass floor; it is not part of this default-discovery report.
export const EXPECTED_E2E_FILE_OUTCOMES = Object.freeze({
  'academic.spec.ts': Object.freeze({ tests: 4, passed: 1, skipped: 3 }),
  'accessibility.spec.ts': Object.freeze({ tests: 5, passed: 5, skipped: 0 }),
  'attendance.spec.ts': Object.freeze({ tests: 4, passed: 1, skipped: 3 }),
  'auth-mfa-totp.spec.ts': Object.freeze({ tests: 4, passed: 0, skipped: 4 }),
  'auth-password-signin.spec.ts': Object.freeze({ tests: 3, passed: 3, skipped: 0 }),
  'auth-recovery.spec.ts': Object.freeze({ tests: 4, passed: 4, skipped: 0 }),
  'auth.spec.ts': Object.freeze({ tests: 11, passed: 7, skipped: 4 }),
  'bff-credential-canary.spec.ts': Object.freeze({ tests: 1, passed: 1, skipped: 0 }),
  'communications.spec.ts': Object.freeze({ tests: 3, passed: 1, skipped: 2 }),
  'dashboard.spec.ts': Object.freeze({ tests: 3, passed: 0, skipped: 3 }),
  'fee-payment-flow.spec.ts': Object.freeze({ tests: 7, passed: 3, skipped: 4 }),
  'full-commercial-platform.spec.ts': Object.freeze({ tests: 2, passed: 2, skipped: 0 }),
  'marketing-to-portal.spec.ts': Object.freeze({ tests: 5, passed: 5, skipped: 0 }),
  'multi-role-dashboard.spec.ts': Object.freeze({ tests: 10, passed: 5, skipped: 5 }),
  'navigation.spec.ts': Object.freeze({ tests: 4, passed: 4, skipped: 0 }),
  'notifications.spec.ts': Object.freeze({ tests: 4, passed: 1, skipped: 3 }),
  'offline.spec.ts': Object.freeze({ tests: 1, passed: 0, skipped: 1 }),
  'onboarding.spec.ts': Object.freeze({ tests: 3, passed: 3, skipped: 0 }),
  'portal-session-custody.spec.ts': Object.freeze({ tests: 3, passed: 3, skipped: 0 }),
  'pwa-disabled.spec.ts': Object.freeze({ tests: 2, passed: 2, skipped: 0 }),
  'pwa-offline-boundary.spec.ts': Object.freeze({ tests: 2, passed: 2, skipped: 0 }),
  'role-boundary.spec.ts': Object.freeze({ tests: 5, passed: 5, skipped: 0 }),
  'security.spec.ts': Object.freeze({ tests: 21, passed: 14, skipped: 7 }),
  'session-expiry.spec.ts': Object.freeze({ tests: 3, passed: 2, skipped: 1 }),
  'student-enrollment.spec.ts': Object.freeze({ tests: 8, passed: 1, skipped: 7 }),
  'tenant-isolation.spec.ts': Object.freeze({ tests: 3, passed: 1, skipped: 2 }),
  'ux-accessibility-critical-journeys.spec.ts': Object.freeze({ tests: 3, passed: 0, skipped: 3 }),
  'ux-attendance-lowend-usability.spec.ts': Object.freeze({ tests: 2, passed: 0, skipped: 2 }),
  'ux-deployed-journey-synthetics.spec.ts': Object.freeze({ tests: 2, passed: 0, skipped: 2 }),
  'ux-effect-confirmation.spec.ts': Object.freeze({ tests: 2, passed: 0, skipped: 2 }),
  'ux-release-gate-evidence.spec.ts': Object.freeze({ tests: 2, passed: 0, skipped: 2 }),
  'ux-responsive-layout.spec.ts': Object.freeze({ tests: 2, passed: 1, skipped: 1 }),
});

export const EXPECTED_LOCAL_PASSES = Object.freeze([
  [
    'XSS Prevention',
    'Auth submission treats XSS vector as inert input: <script>window.__xss_triggered=true</scr',
  ],
  [
    'XSS Prevention',
    'Auth submission treats XSS vector as inert input: "><img src=x onerror="window.__xss_trigg',
  ],
  [
    'XSS Prevention',
    "Auth submission treats XSS vector as inert input: ';window.__xss_triggered=true;//@test.in",
  ],
  [
    'XSS Prevention',
    'Auth submission treats XSS vector as inert input: <svg onload="window.__xss_triggered=true',
  ],
  [
    'XSS Prevention',
    'Auth submission treats XSS vector as inert input: javascript:window.__xss_triggered=true@t',
  ],
  ['Authentication Bypass', 'Unauthenticated access to /admin/dashboard is redirected'],
  ['Authentication Bypass', 'Unauthenticated access to /finance/dashboard is redirected'],
  ['Authentication Bypass', 'Unauthenticated access to /staff is redirected'],
  ['Authentication Bypass', 'Unauthenticated access to /teacher/home is redirected'],
  ['Session Fixation', 'Session tokens are not reflected from request parameters'],
  ['Clickjacking Prevention', 'App cannot be embedded in an iframe (X-Frame-Options)'],
  [
    'Sensitive Data Exposure',
    'Generic invalid-credentials response does not reveal whether an account exists',
  ],
  ['Sensitive Data Exposure', 'Error pages do not expose stack traces in production'],
  ['Security Headers via Browser', 'App response includes essential security headers'],
]);

export const EXPECTED_API_SKIPS = Object.freeze([
  [
    'XSS Prevention',
    'Content-Type is application/json for API responses (prevents MIME sniffing XSS)',
  ],
  ['CSRF Protection', 'State-changing requests without auth are rejected'],
  ['CSRF Protection', 'Cross-origin request to API returns no auth cookie (SameSite enforcement)'],
  ['Authentication Bypass', 'JWT with forged "admin" role claim is rejected by API'],
  ['Authentication Bypass', 'Expired JWT is rejected'],
  ['Clickjacking Prevention', 'API endpoint returns X-Frame-Options: DENY'],
  [
    'Sensitive Data Exposure',
    'API /health endpoint does not expose internal version or DB connection strings',
  ],
]);

// Exact labels from apps/portal/e2e/auth-principals.ts (requirementLabels), which
// auth.fixture.ts renders into each principal's NOT VERIFIED skip reason.
const SEED_FILE =
  'deploy/selfhost/seed-credentials.local.env (seed.sh, then seed/e2e-principals.mjs)';
const PRINCIPAL_REQUIREMENTS = Object.freeze({
  default: 'E2E_USER_EMAIL / E2E_USER_PASSWORD',
  admin:
    'E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD (optional E2E_ADMIN_TOTP_SECRET), or ' +
    `SYNTH_ADMIN_EMAIL / SYNTH_ADMIN_PASSWORD / SYNTH_ADMIN_TOTP_SECRET in ${SEED_FILE}`,
  teacher:
    `E2E_TEACHER_EMAIL / E2E_TEACHER_PASSWORD, or SYNTH_TEACHER_EMAIL / SYNTH_TEACHER_PASSWORD in ${SEED_FILE}`,
  parent: 'E2E_PARENT_EMAIL / E2E_PARENT_PASSWORD',
  student:
    'E2E_STUDENT_EMAIL / E2E_STUDENT_PASSWORD, or ' +
    `SYNTH_LEARNER_EMAIL / SYNTH_LEARNER_PASSWORD / SYNTH_LEARNER_TOTP_SECRET in ${SEED_FILE}`,
  finance:
    `E2E_FINANCE_EMAIL / E2E_FINANCE_PASSWORD, or SYNTH_PREPARER_EMAIL / SYNTH_PREPARER_PASSWORD in ${SEED_FILE}`,
  // The role-holding seeded administrator (apps/portal/e2e/auth-principals.ts): the admin screens are
  // admitted by the role label, which the grant-only E2E_ADMIN_* principal does not hold.
  seededAdmin:
    `SYNTH_ADMIN_EMAIL / SYNTH_ADMIN_PASSWORD / SYNTH_ADMIN_TOTP_SECRET in ${SEED_FILE} (never E2E_ADMIN_*)`,
});

const PRINCIPAL_SKIP_REASONS = Object.freeze(
  Object.fromEntries(
    Object.entries(PRINCIPAL_REQUIREMENTS).map(([principal, variables]) => [
      principal,
      `NOT VERIFIED: the ${principal} authenticated Playwright journey did not run; ` +
        `${variables} are unset.`,
    ])
  )
);
const FINANCE_SKIP_REASON =
  'NOT VERIFIED: the authenticated finance checks (invoice list, payment list) did NOT run ' +
  '— E2E_USER_EMAIL / E2E_USER_PASSWORD are unset, so no real session could be established ' +
  'and nothing about the money path was exercised. Supply a dedicated low-privilege test ' +
  'account to run them, or set E2E_REQUIRE_API=true to make their absence a failure ' +
  '(docs/OWNER_ACTIONS.md §5b).';
const BACKEND_SKIP_REASON =
  'NOT VERIFIED: requires a reachable backend — set E2E_BACKEND_URL to run';
// The UX specs run their harness and audit module only from the Vite dev
// server; gate [32] serves the production build, so these skip by design.
const UX_HARNESS_SKIP_REASON =
  'NOT VERIFIED here: the UX harness is served only by the Vite dev server.';
const UX_AUDIT_SKIP_REASON =
  'NOT VERIFIED here: the audit module is loaded from the Vite dev server.';
const ATTENDANCE_CLASS_SKIP_REASON =
  'NOT VERIFIED: E2E_ATTENDANCE_CLASS_ID (a seeded class with at least 50 enrolled learners) is unset.';
// A `test.skip(title)` whose title names the gap: one description-less skip
// located in the spec. No gate-[32] manifest row uses it since
// full-school-ops-a.spec.ts became a staging journey (declareListAJourney): it
// declares no test without E2E_LIST_A_JOURNEYS=true and its seeded principals.
const NOT_PROVEN_TITLE_PREFIX = 'NOT_PROVEN: ';
const BFF_BUILD_NOT_VERIFIED =
  'E2E_BFF_WEB_SESSION is not true: this run did not use a BFF-mode portal build.';
// Skip categories with an exact, ordered annotation list (all located in the spec).
const COMPOSITE_SKIP_REASONS = Object.freeze({
  ux_harness: Object.freeze([UX_HARNESS_SKIP_REASON]),
  ux_audit: Object.freeze([UX_AUDIT_SKIP_REASON]),
  ux_audit_teacher: Object.freeze([UX_AUDIT_SKIP_REASON, 'teacher']),
  teacher_attendance_class: Object.freeze(['teacher', ATTENDANCE_CLASS_SKIP_REASON]),
});
// Passing tests that carry pinned, non-skip annotations (they still count as passes).
const ANNOTATED_PASSES = Object.freeze({
  pass_bff_build_unconfirmed: 'bff-credential-canary.spec.ts',
  pass_ux_responsive_report: 'ux-responsive-layout.spec.ts',
});
const UX_RESPONSIVE_SAMPLES = Object.freeze(
  [360, 768, 1280].flatMap((width) => [1, 2].map((scale) => `/auth@${width}x${scale}`))
);
const OFFLINE_SKIP_REASON =
  'NOT VERIFIED: no service worker was registered in the general portal E2E lane, which ' +
  'deliberately disables PWA generation. Gate [40] separately builds the PWA and requires ' +
  'its offline cache proof with E2E_REQUIRE_SERVICE_WORKER=true.';

function identity(parts) {
  return parts.join(ID_SEPARATOR);
}

function assertion(condition, message) {
  if (!condition) throw new Error(message);
}

function exactArray(value, label) {
  assertion(Array.isArray(value), `${label} must be an array`);
  return value;
}

function exactKeys(actual, expected, label) {
  const actualSet = new Set(actual);
  const expectedSet = new Set(expected);
  const missing = [...expectedSet].filter((item) => !actualSet.has(item));
  const extra = [...actualSet].filter((item) => !expectedSet.has(item));
  assertion(actual.length === actualSet.size, `${label} contains duplicate identities`);
  assertion(
    missing.length === 0 && extra.length === 0 && actual.length === expected.length,
    `${label} identity mismatch; missing=[${missing.join(', ')}], extra=[${extra.join(', ')}]`
  );
}

function flattenTests(report) {
  const roots = exactArray(report.suites, 'report.suites');
  const expectedFiles = Object.keys(EXPECTED_E2E_FILE_OUTCOMES);
  exactKeys(
    roots.map((root) => root?.file),
    expectedFiles,
    'portal E2E file inventory'
  );

  const records = [];
  function walk(suite, parents, file) {
    for (const spec of exactArray(suite.specs ?? [], `${identity(parents) || file}.specs`)) {
      assertion(spec?.file === file, `unexpected spec file for ${spec?.title}: ${spec?.file}`);
      assertion(spec?.ok === true, `spec is not OK: ${file} ${spec?.title}`);
      assertion(
        typeof spec?.id === 'string' && spec.id.length > 0,
        `spec has no id: ${file} ${spec?.title}`
      );
      const tests = exactArray(spec.tests, `${file} ${spec?.title}.tests`);
      assertion(tests.length === 1, `${file} ${spec?.title} must have one project result`);
      records.push({
        file,
        key: identity([...parents, spec.title]),
        fullKey: identity([file, ...parents, spec.title]),
        spec,
        test: tests[0],
      });
    }
    for (const child of exactArray(suite.suites ?? [], `${identity(parents) || file}.suites`)) {
      assertion(
        typeof child?.title === 'string' && child.title.length > 0,
        `${file} nested suite has no title`
      );
      walk(child, [...parents, child.title], file);
    }
  }

  for (const root of roots) {
    const file = root.file;
    assertion(root?.title === file, `unexpected root suite for ${file}: ${root?.title}`);
    walk(root, [], file);
  }
  return records;
}

function assertNoErrors(value, label) {
  assertion(Array.isArray(value) && value.length === 0, `${label} must be an empty array`);
}

function assertSingleResult(record, expectedStatus) {
  const { fullKey, test } = record;
  assertion(test?.projectId === PROJECT, `${fullKey} has projectId ${test?.projectId}`);
  assertion(test?.projectName === PROJECT, `${fullKey} has projectName ${test?.projectName}`);
  const results = exactArray(test?.results, `${fullKey}.results`);
  assertion(results.length === 1, `${fullKey} must have one attempt; retries/flakes are forbidden`);
  const result = results[0];
  assertion(result?.retry === 0, `${fullKey} has retry ${result?.retry}`);
  assertion(result?.status === expectedStatus, `${fullKey} result status is ${result?.status}`);
  assertNoErrors(result?.errors, `${fullKey}.results[0].errors`);
  return result;
}

function expectedNotVerifiedMessage(title) {
  return (
    `NOT VERIFIED: ${title} — the API was unreachable, so this security ` +
    'assertion did not run. Set E2E_REQUIRE_API=true to make this a failure.'
  );
}

function normalizedAnnotations(value, label) {
  return exactArray(value, label).map((entry) => ({
    type: entry?.type,
    description: entry?.description,
    location: entry?.location,
  }));
}

function assertApiAnnotations(value, title, label) {
  const annotations = normalizedAnnotations(value, label);
  assertion(annotations.length === 2, `${label} must contain exactly two annotations`);
  assertion(
    annotations[0].type === 'not-verified' && annotations[1].type === 'skip',
    `${label} must contain ordered not-verified and skip annotations`
  );
  const message = expectedNotVerifiedMessage(title);
  assertion(
    annotations.every((annotation) => annotation.description === message),
    `${label} does not bind the exact NOT VERIFIED reason`
  );
  const skipLocation = annotations[1].location;
  const locationFile = String(skipLocation?.file ?? '').replaceAll('\\', '/');
  assertion(
    locationFile.endsWith('/apps/portal/e2e/require-api.ts'),
    `${label} skip did not originate in require-api.ts`
  );
  assertion(
    Number.isInteger(skipLocation?.line) && skipLocation.line > 0,
    `${label} skip has no source line`
  );
}

function assertLocalPass(record) {
  const { fullKey, test } = record;
  assertion(test?.status === 'expected', `${fullKey} is not an expected pass`);
  assertion(
    test?.expectedStatus === 'passed',
    `${fullKey} expectedStatus is ${test?.expectedStatus}`
  );
  assertNoErrors(test?.annotations, `${fullKey}.annotations`);
  const result = assertSingleResult(record, 'passed');
  assertNoErrors(result?.annotations, `${fullKey}.results[0].annotations`);
}

function uxResponsiveSample(annotation, label) {
  assertion(annotation.type === 'ux-responsive-report-only', `${label} type changed`);
  assertion(annotation.location === undefined, `${label} has a forged location`);
  let sample;
  try {
    sample = JSON.parse(annotation.description);
  } catch {
    throw new Error(`${label} is not a JSON measurement`);
  }
  assertion(
    Number.isFinite(sample?.overflowPx) && typeof sample?.viewportBlocksZoom === 'boolean',
    `${label} lacks its overflow/zoom measurement`
  );
  return `${sample.path}@${sample.width}x${sample.scale}`;
}

function assertAnnotatedPassAnnotations(annotations, record, kind, label) {
  assertion(ANNOTATED_PASSES[kind] === record.file, `${record.fullKey} uses ${kind} outside its file`);
  if (kind === 'pass_bff_build_unconfirmed') {
    assertion(annotations.length === 1, `${label} annotation count changed`);
    assertion(annotations[0].type === 'NOT VERIFIED', `${label}[0] type changed`);
    assertion(annotations[0].description === BFF_BUILD_NOT_VERIFIED, `${label}[0] reason changed`);
    assertion(annotations[0].location === undefined, `${label}[0] has a forged location`);
    return;
  }
  const samples = annotations.map((annotation, index) =>
    uxResponsiveSample(annotation, `${label}[${index}]`)
  );
  assertion(
    JSON.stringify(samples) === JSON.stringify(UX_RESPONSIVE_SAMPLES),
    `${label} responsive samples changed: ${samples.join(', ')}`
  );
}

function assertAnnotatedPass(record, kind) {
  const { fullKey, test } = record;
  assertion(test?.status === 'expected', `${fullKey} is not an expected pass`);
  assertion(
    test?.expectedStatus === 'passed',
    `${fullKey} expectedStatus is ${test?.expectedStatus}`
  );
  const result = assertSingleResult(record, 'passed');
  const testAnnotations = normalizedAnnotations(test?.annotations, `${fullKey}.annotations`);
  const resultAnnotations = normalizedAnnotations(
    result?.annotations,
    `${fullKey}.results[0].annotations`
  );
  assertion(
    JSON.stringify(testAnnotations) === JSON.stringify(resultAnnotations),
    `${fullKey} test/result annotations disagree`
  );
  assertAnnotatedPassAnnotations(testAnnotations, record, kind, `${fullKey}.annotations`);
}

function isPassKind(kind) {
  return kind === 'pass' || Object.hasOwn(ANNOTATED_PASSES, kind);
}

function assertLocalSkipAnnotations(annotations, record, kind, label) {
  const { file, fullKey } = record;
  let expected;
  if (kind === 'offline') {
    expected = [
      { type: 'not-verified', description: OFFLINE_SKIP_REASON },
      { type: 'skip', description: OFFLINE_SKIP_REASON },
    ];
  } else if (kind === 'finance_session') {
    expected = [{ type: 'skip', description: FINANCE_SKIP_REASON }];
  } else if (kind === 'admin_backend') {
    expected = [
      { type: 'skip', description: PRINCIPAL_SKIP_REASONS.admin },
      { type: 'skip', description: BACKEND_SKIP_REASON },
    ];
  } else if (kind === 'not_proven') {
    assertion(
      record.spec?.title?.startsWith(NOT_PROVEN_TITLE_PREFIX),
      `${fullKey} is a not_proven skip without a ${NOT_PROVEN_TITLE_PREFIX.trim()} title`
    );
    expected = [{ type: 'skip', description: undefined }];
  } else if (Object.hasOwn(COMPOSITE_SKIP_REASONS, kind)) {
    expected = COMPOSITE_SKIP_REASONS[kind].map((reason) => ({
      type: 'skip',
      description: PRINCIPAL_SKIP_REASONS[reason] ?? reason,
    }));
  } else {
    assertion(
      Object.hasOwn(PRINCIPAL_SKIP_REASONS, kind),
      `${fullKey} has unknown skip category ${kind}`
    );
    expected = [{ type: 'skip', description: PRINCIPAL_SKIP_REASONS[kind] }];
  }

  assertion(annotations.length === expected.length, `${label} annotation count changed`);
  expected.forEach((contract, index) => {
    const annotation = annotations[index];
    assertion(annotation.type === contract.type, `${label}[${index}] type changed`);
    assertion(
      annotation.description === contract.description,
      `${label}[${index}] NOT VERIFIED reason changed`
    );
    if (contract.type === 'skip') {
      const locationFile = String(annotation.location?.file ?? '').replaceAll('\\', '/');
      assertion(
        locationFile.endsWith(`/apps/portal/e2e/${file}`),
        `${label}[${index}] skip did not originate in ${file}`
      );
      assertion(
        Number.isInteger(annotation.location?.line) && annotation.location.line > 0,
        `${label}[${index}] skip has no source line`
      );
    } else {
      assertion(annotation.location === undefined, `${label}[${index}] has a forged location`);
    }
  });
}

function assertExplicitSkip(record, kind) {
  const { file, fullKey, spec, test } = record;
  assertion(test?.status === 'skipped', `${fullKey} is not an explicit skip`);
  assertion(
    test?.expectedStatus === 'skipped',
    `${fullKey} expectedStatus is ${test?.expectedStatus}`
  );
  const result = assertSingleResult(record, 'skipped');
  const testAnnotations = normalizedAnnotations(test?.annotations, `${fullKey}.annotations`);
  const resultAnnotations = normalizedAnnotations(
    result?.annotations,
    `${fullKey}.results[0].annotations`
  );
  assertion(
    JSON.stringify(testAnnotations) === JSON.stringify(resultAnnotations),
    `${fullKey} test/result annotations disagree`
  );

  if (kind === 'api') {
    assertion(
      file === SECURITY_FILE || file === 'tenant-isolation.spec.ts',
      `${fullKey} uses an API-unreachable skip outside an API-probe file`
    );
    assertApiAnnotations(test.annotations, spec.title, `${fullKey}.annotations`);
    assertApiAnnotations(result.annotations, spec.title, `${fullKey}.results[0].annotations`);
    return;
  }
  assertLocalSkipAnnotations(testAnnotations, record, kind, `${fullKey}.annotations`);
  assertLocalSkipAnnotations(resultAnnotations, record, kind, `${fullKey}.results[0].annotations`);
}

function assertSecurityIdentityContract(records) {
  const securityRecords = records.filter(({ file }) => file === SECURITY_FILE);
  const localKeys = EXPECTED_LOCAL_PASSES.map(identity);
  const apiKeys = EXPECTED_API_SKIPS.map(identity);
  exactKeys(
    securityRecords.map(({ key }) => key),
    [...localKeys, ...apiKeys],
    'security test inventory'
  );
  const byKey = new Map(securityRecords.map((record) => [record.key, record]));
  for (const key of localKeys) assertLocalPass(byKey.get(key));
  for (const key of apiKeys) assertExplicitSkip(byKey.get(key), 'api');
}

export function verifyPortalSecurityReport(report) {
  assertion(
    report && typeof report === 'object' && !Array.isArray(report),
    'report must be an object'
  );
  assertNoErrors(report.errors, 'report.errors');

  const projects = exactArray(report.config?.projects, 'report.config.projects');
  assertion(projects.length === 1, `expected one Playwright project, found ${projects.length}`);
  const project = projects[0];
  assertion(project?.id === PROJECT, `unexpected project id: ${project?.id}`);
  assertion(project?.name === PROJECT, `unexpected project name: ${project?.name}`);
  assertion(project?.repeatEach === 1, `repeatEach must be 1, found ${project?.repeatEach}`);
  assertion(project?.retries === 0, `configured retries changed: ${project?.retries}`);
  assertion(report.config?.forbidOnly === true, 'forbidOnly must be true');
  assertion(report.config?.failOnFlakyTests === true, 'failOnFlakyTests must be true');
  assertion(report.config?.grepInvert === null, 'grepInvert must be disabled');
  assertion(
    report.config?.grep && Object.keys(report.config.grep).length === 0,
    'grep must not narrow the full suite'
  );
  assertion(report.config?.shard === null, 'the local full-suite report must not be sharded');

  const expectedTotals = Object.values(EXPECTED_E2E_FILE_OUTCOMES).reduce(
    (totals, outcome) => ({
      tests: totals.tests + outcome.tests,
      passed: totals.passed + outcome.passed,
      skipped: totals.skipped + outcome.skipped,
    }),
    { tests: 0, passed: 0, skipped: 0 }
  );
  const stats = report.stats;
  assertion(stats?.expected === expectedTotals.passed, `expected-pass total is ${stats?.expected}`);
  assertion(stats?.skipped === expectedTotals.skipped, `skip total is ${stats?.skipped}`);
  assertion(stats?.unexpected === 0, `unexpected-test total is ${stats?.unexpected}`);
  assertion(stats?.flaky === 0, `flaky-test total is ${stats?.flaky}`);

  const records = flattenTests(report);
  assertion(
    records.length === expectedTotals.tests,
    `expected ${expectedTotals.tests} test records, found ${records.length}`
  );
  const ids = records.map(({ spec }) => spec.id);
  assertion(new Set(ids).size === ids.length, 'report contains duplicate Playwright spec ids');
  const fullKeys = records.map(({ fullKey }) => fullKey);
  assertion(
    new Set(fullKeys).size === fullKeys.length,
    'report contains duplicate full test identities'
  );
  const expectedManifestKeys = EXPECTED_E2E_TESTS.map(([file, key]) => identity([file, key]));
  exactKeys(fullKeys, expectedManifestKeys, 'full portal E2E test manifest');

  assertion(EXPECTED_E2E_TESTS.length === expectedTotals.tests, 'manifest test total changed');
  assertion(
    EXPECTED_E2E_TESTS.filter(([, , kind]) => isPassKind(kind)).length === expectedTotals.passed,
    'manifest pass total changed'
  );
  assertion(
    EXPECTED_E2E_TESTS.filter(([, , kind]) => !isPassKind(kind)).length === expectedTotals.skipped,
    'manifest skip total changed'
  );

  for (const [file, expected] of Object.entries(EXPECTED_E2E_FILE_OUTCOMES)) {
    const fileRecords = records.filter((record) => record.file === file);
    const passed = fileRecords.filter((record) => record.test?.status === 'expected');
    const skipped = fileRecords.filter((record) => record.test?.status === 'skipped');
    assertion(fileRecords.length === expected.tests, `${file} test count is ${fileRecords.length}`);
    assertion(passed.length === expected.passed, `${file} pass count is ${passed.length}`);
    assertion(skipped.length === expected.skipped, `${file} skip count is ${skipped.length}`);
  }
  const byFullKey = new Map(records.map((record) => [record.fullKey, record]));
  for (const [file, key, kind] of EXPECTED_E2E_TESTS) {
    const record = byFullKey.get(identity([file, key]));
    if (kind === 'pass') assertLocalPass(record);
    else if (Object.hasOwn(ANNOTATED_PASSES, kind)) assertAnnotatedPass(record, kind);
    else assertExplicitSkip(record, kind);
  }
  assertSecurityIdentityContract(records);

  return {
    files: Object.keys(EXPECTED_E2E_FILE_OUTCOMES).length,
    tests: expectedTotals.tests,
    passed: expectedTotals.passed,
    skipped: expectedTotals.skipped,
    securityPassed: EXPECTED_LOCAL_PASSES.length,
    securitySkipped: EXPECTED_API_SKIPS.length,
  };
}

function main(argv) {
  if (argv.length !== 1)
    throw new Error('usage: node scripts/verify-portal-security-report.mjs <report.json>');
  const raw = readFileSync(argv[0], 'utf8');
  const report = JSON.parse(raw);
  const result = verifyPortalSecurityReport(report);
  console.log(
    `PASS: portal E2E report binds ${result.tests} tests in ${result.files} files ` +
      `(${result.passed} local passes, ${result.skipped} explicit NOT VERIFIED skips; ` +
      `security ${result.securityPassed}/${result.securitySkipped})`
  );
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(
      `FAIL: portal E2E report: ${error instanceof Error ? error.message : String(error)}`
    );
    process.exitCode = 1;
  }
}
