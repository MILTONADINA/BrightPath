import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import {
  EXPECTED_E2E_FILE_OUTCOMES,
  verifyPortalSecurityReport,
} from './verify-portal-security-report.mjs';
import { EXPECTED_E2E_TESTS } from './portal-e2e-manifest.mjs';

const DEFAULT_SKIP =
  'NOT VERIFIED: the default authenticated Playwright journey did not run; ' +
  'E2E_USER_EMAIL / E2E_USER_PASSWORD are unset.';
const OFFLINE_SKIP =
  'NOT VERIFIED: no service worker was registered in the general portal E2E lane, which ' +
  'deliberately disables PWA generation. Gate [40] separately builds the PWA and requires ' +
  'its offline cache proof with E2E_REQUIRE_SERVICE_WORKER=true.';
const FINANCE_SKIP =
  'NOT VERIFIED: the authenticated finance checks (invoice list, payment list) did NOT run ' +
  '— E2E_USER_EMAIL / E2E_USER_PASSWORD are unset, so no real session could be established ' +
  'and nothing about the money path was exercised. Supply a dedicated low-privilege test ' +
  'account to run them, or set E2E_REQUIRE_API=true to make their absence a failure ' +
  '(docs/OWNER_ACTIONS.md §5b).';
const BACKEND_SKIP = 'NOT VERIFIED: requires a reachable backend — set E2E_BACKEND_URL to run';
const SEED_FILE =
  'deploy/selfhost/seed-credentials.local.env (seed.sh, then seed/e2e-principals.mjs)';
const PRINCIPAL_VARIABLES = {
  default: 'E2E_USER_EMAIL / E2E_USER_PASSWORD',
  admin:
    'E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD (optional E2E_ADMIN_TOTP_SECRET), or ' +
    `SYNTH_ADMIN_EMAIL / SYNTH_ADMIN_PASSWORD / SYNTH_ADMIN_TOTP_SECRET in ${SEED_FILE}`,
  teacher: `E2E_TEACHER_EMAIL / E2E_TEACHER_PASSWORD, or SYNTH_TEACHER_EMAIL / SYNTH_TEACHER_PASSWORD in ${SEED_FILE}`,
  parent: 'E2E_PARENT_EMAIL / E2E_PARENT_PASSWORD',
  student:
    'E2E_STUDENT_EMAIL / E2E_STUDENT_PASSWORD, or ' +
    `SYNTH_LEARNER_EMAIL / SYNTH_LEARNER_PASSWORD / SYNTH_LEARNER_TOTP_SECRET in ${SEED_FILE}`,
  finance: `E2E_FINANCE_EMAIL / E2E_FINANCE_PASSWORD, or SYNTH_PREPARER_EMAIL / SYNTH_PREPARER_PASSWORD in ${SEED_FILE}`,
  seededAdmin: `SYNTH_ADMIN_EMAIL / SYNTH_ADMIN_PASSWORD / SYNTH_ADMIN_TOTP_SECRET in ${SEED_FILE} (never E2E_ADMIN_*)`,
};
const UX_HARNESS_SKIP = 'NOT VERIFIED here: the UX harness is served only by the Vite dev server.';
const UX_AUDIT_SKIP = 'NOT VERIFIED here: the audit module is loaded from the Vite dev server.';
const ATTENDANCE_CLASS_SKIP =
  'NOT VERIFIED: E2E_ATTENDANCE_CLASS_ID (a seeded class with at least 50 enrolled learners) is unset.';
const BFF_BUILD_NOT_VERIFIED =
  'E2E_BFF_WEB_SESSION is not true: this run did not use a BFF-mode portal build.';

function principalSkip(principal, variables) {
  return (
    `NOT VERIFIED: the ${principal} authenticated Playwright journey did not run; ` +
    `${variables} are unset.`
  );
}

function apiMessage(title) {
  return (
    `NOT VERIFIED: ${title} — the API was unreachable, so this security ` +
    'assertion did not run. Set E2E_REQUIRE_API=true to make this a failure.'
  );
}

function skipAnnotations(reason, api = false) {
  if (!api) {
    return [
      {
        type: 'skip',
        description: reason,
        location: { file: '/checkout/apps/portal/e2e/auth.fixture.ts', line: 20, column: 3 },
      },
    ];
  }
  return [
    { type: 'not-verified', description: reason },
    {
      type: 'skip',
      description: reason,
      location: {
        file: '/checkout/apps/portal/e2e/require-api.ts',
        line: 50,
        column: 8,
      },
    },
  ];
}

let nextId = 0;
function annotationsForKind(file, title, kind) {
  if (kind === 'pass') return [];
  if (kind === 'pass_bff_build_unconfirmed') {
    return [{ type: 'NOT VERIFIED', description: BFF_BUILD_NOT_VERIFIED }];
  }
  if (kind === 'pass_ux_responsive_report') {
    return [360, 768, 1280].flatMap((width) =>
      [1, 2].map((scale) => ({
        type: 'ux-responsive-report-only',
        description: JSON.stringify({
          path: '/auth',
          width,
          scale,
          overflowPx: 0,
          viewportBlocksZoom: false,
        }),
      }))
    );
  }
  if (kind === 'api') return skipAnnotations(apiMessage(title), true);
  if (kind === 'offline') {
    return [
      { type: 'not-verified', description: OFFLINE_SKIP },
      {
        type: 'skip',
        description: OFFLINE_SKIP,
        location: { file: `/checkout/apps/portal/e2e/${file}`, line: 50, column: 8 },
      },
    ];
  }
  if (kind === 'not_proven') {
    return [{ type: 'skip', location: { file: `/checkout/apps/portal/e2e/${file}`, line: 30, column: 5 } }];
  }
  const principal = (name) => principalSkip(name, PRINCIPAL_VARIABLES[name]);
  const reasons = {
    admin_backend: () => [principal('admin'), BACKEND_SKIP],
    finance_session: () => [FINANCE_SKIP],
    ux_harness: () => [UX_HARNESS_SKIP],
    ux_audit: () => [UX_AUDIT_SKIP],
    ux_audit_teacher: () => [UX_AUDIT_SKIP, principal('teacher')],
    teacher_attendance_class: () => [principal('teacher'), ATTENDANCE_CLASS_SKIP],
  }[kind]?.() ?? [principal(kind)];
  return reasons.map((description, index) => ({
    type: 'skip',
    description,
    location: {
      file: `/checkout/apps/portal/e2e/${file}`,
      line: 20 + index,
      column: 3,
    },
  }));
}

function specRecord(file, title, kind) {
  const skipped = !kind.startsWith('pass');
  const annotations = annotationsForKind(file, title, kind);
  const index = nextId++;
  return {
    title,
    ok: true,
    id: `spec-${index}`,
    file,
    line: index + 1,
    column: 1,
    tests: [
      {
        timeout: 30_000,
        annotations: structuredClone(annotations),
        expectedStatus: skipped ? 'skipped' : 'passed',
        projectId: 'chromium',
        projectName: 'chromium',
        status: skipped ? 'skipped' : 'expected',
        results: [
          {
            status: skipped ? 'skipped' : 'passed',
            retry: 0,
            errors: [],
            annotations: structuredClone(annotations),
          },
        ],
      },
    ],
  };
}

function addManifestSpec(root, key, kind) {
  const parts = key.split(' › ');
  const title = parts.pop();
  let parent = root;
  for (const suiteTitle of parts) {
    let child = parent.suites.find((suite) => suite.title === suiteTitle);
    if (!child) {
      child = { title: suiteTitle, file: root.file, specs: [], suites: [] };
      parent.suites.push(child);
    }
    parent = child;
  }
  parent.specs.push(specRecord(root.file, title, kind));
}

function validReport() {
  nextId = 0;
  const suites = Object.keys(EXPECTED_E2E_FILE_OUTCOMES).map((file) => ({
    title: file,
    file,
    specs: [],
    suites: [],
  }));
  for (const [file, key, kind] of EXPECTED_E2E_TESTS) {
    addManifestSpec(
      suites.find((suite) => suite.file === file),
      key,
      kind
    );
  }
  const totals = Object.values(EXPECTED_E2E_FILE_OUTCOMES).reduce(
    (result, outcome) => ({
      expected: result.expected + outcome.passed,
      skipped: result.skipped + outcome.skipped,
    }),
    { expected: 0, skipped: 0 }
  );
  return {
    config: {
      rootDir: '/checkout/apps/portal/e2e',
      forbidOnly: true,
      failOnFlakyTests: true,
      grep: {},
      grepInvert: null,
      shard: null,
      projects: [{ id: 'chromium', name: 'chromium', repeatEach: 1, retries: 0 }],
    },
    suites,
    errors: [],
    stats: { ...totals, unexpected: 0, flaky: 0 },
  };
}

function mutate(mutator) {
  const report = validReport();
  mutator(report);
  return report;
}

function allSpecs(report) {
  const specs = [];
  const walk = (suite) => {
    specs.push(...(suite.specs ?? []));
    for (const child of suite.suites ?? []) walk(child);
  };
  for (const root of report.suites) walk(root);
  return specs;
}

function fileSpecs(report, file) {
  const root = report.suites.find((suite) => suite.file === file);
  const wrapped = { suites: root ? [root] : [] };
  return allSpecs(wrapped);
}

// b80a69716c moved the 12 selfhost cases to gate [71]. The measured default
// inventory retains every other identity and the unchanged 14/7 security split.
test('accepts the exact 32-file, 138-test, and 14/7 security contract', () => {
  assert.deepEqual(verifyPortalSecurityReport(validReport()), {
    files: 32,
    tests: 138,
    passed: 77,
    skipped: 61,
    securityPassed: 14,
    securitySkipped: 7,
  });
});

test('rejects a missing or substituted test file', () => {
  assert.throws(
    () => verifyPortalSecurityReport(mutate((report) => report.suites.pop())),
    /file inventory identity mismatch/
  );
  assert.throws(
    () =>
      verifyPortalSecurityReport(
        mutate((report) => {
          report.suites[0].file = 'substitute.spec.ts';
          report.suites[0].title = 'substitute.spec.ts';
        })
      ),
    /file inventory identity mismatch/
  );
});

test('rejects a narrowed file or altered per-file outcome allocation', () => {
  assert.throws(
    () =>
      verifyPortalSecurityReport(
        mutate((report) => {
          report.suites
            .find((suite) => suite.file === 'accessibility.spec.ts')
            .suites[0].specs.pop();
        })
      ),
    /expected 138 test records/
  );
  assert.throws(
    () =>
      verifyPortalSecurityReport(
        mutate((report) => {
          const target = fileSpecs(report, 'accessibility.spec.ts')[0].tests[0];
          const annotations = skipAnnotations(DEFAULT_SKIP);
          target.status = 'skipped';
          target.expectedStatus = 'skipped';
          target.annotations = annotations;
          target.results[0].status = 'skipped';
          target.results[0].annotations = structuredClone(annotations);
        })
      ),
    /accessibility\.spec\.ts pass count/
  );
});

test('rejects a missing or extra exact security identity', () => {
  assert.throws(
    () =>
      verifyPortalSecurityReport(
        mutate((report) => {
          fileSpecs(report, 'security.spec.ts')[0].title = 'substituted security control';
        })
      ),
    /full portal E2E test manifest identity mismatch/
  );
});

test('rejects non-security renames and pass/skip identity swaps with unchanged totals', () => {
  assert.throws(
    () =>
      verifyPortalSecurityReport(
        mutate((report) => {
          fileSpecs(report, 'accessibility.spec.ts')[0].title = 'renamed accessibility check';
        })
      ),
    /full portal E2E test manifest identity mismatch/
  );
  assert.throws(
    () =>
      verifyPortalSecurityReport(
        mutate((report) => {
          const specs = fileSpecs(report, 'academic.spec.ts');
          [specs[0].tests, specs.at(-1).tests] = [specs.at(-1).tests, specs[0].tests];
        })
      ),
    /not an explicit skip|not an expected pass/
  );
});

test('rejects duplicate Playwright ids and duplicate full identities', () => {
  assert.throws(
    () =>
      verifyPortalSecurityReport(
        mutate((report) => {
          const specs = allSpecs(report);
          specs[1].id = specs[0].id;
        })
      ),
    /duplicate Playwright spec ids/
  );
  assert.throws(
    () =>
      verifyPortalSecurityReport(
        mutate((report) => {
          const specs = fileSpecs(report, 'accessibility.spec.ts');
          specs[1].title = specs[0].title;
        })
      ),
    /duplicate full test identities/
  );
});

test('rejects unannotated, unknown, and wrong-file skip reasons', () => {
  for (const change of [
    (target) => {
      target.annotations = [];
      target.results[0].annotations = [];
    },
    (target) => {
      target.annotations[0].description = 'NOT VERIFIED: vague';
      target.results[0].annotations[0].description = 'NOT VERIFIED: vague';
    },
    (target) => {
      target.annotations[0].description = OFFLINE_SKIP;
      target.results[0].annotations[0].description = OFFLINE_SKIP;
    },
  ]) {
    assert.throws(
      () =>
        verifyPortalSecurityReport(
          mutate((report) => {
            const target = fileSpecs(report, 'auth.spec.ts').find(
              (spec) => spec.tests[0].status === 'skipped'
            ).tests[0];
            change(target);
          })
        ),
      /annotation|unrecognized NOT VERIFIED reason/
    );
  }
});

test('pins every spec file the gate runs, including the 12 added after the 19-file pin that still run here', () => {
  for (const file of [
    'auth-mfa-totp.spec.ts',
    'auth-password-signin.spec.ts',
    'auth-recovery.spec.ts',
    'bff-credential-canary.spec.ts',
    'full-commercial-platform.spec.ts',
    'pwa-offline-boundary.spec.ts',
    'ux-accessibility-critical-journeys.spec.ts',
    'ux-attendance-lowend-usability.spec.ts',
    'ux-deployed-journey-synthetics.spec.ts',
    'ux-effect-confirmation.spec.ts',
    'ux-release-gate-evidence.spec.ts',
    'ux-responsive-layout.spec.ts',
  ]) {
    assert.ok(Object.hasOwn(EXPECTED_E2E_FILE_OUTCOMES, file), `${file} is pinned`);
    assert.ok(
      EXPECTED_E2E_TESTS.some(([manifestFile]) => manifestFile === file),
      `${file} has manifest identities`
    );
    assert.throws(
      () =>
        verifyPortalSecurityReport(
          mutate((report) => {
            report.suites = report.suites.filter((suite) => suite.file !== file);
          })
        ),
      /file inventory identity mismatch/,
      `dropping ${file} must fail`
    );
  }
});

test('rejects a stale principal requirement label', () => {
  const stale = principalSkip('admin', 'E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD');
  assert.throws(
    () =>
      verifyPortalSecurityReport(
        mutate((report) => {
          const target = fileSpecs(report, 'auth-mfa-totp.spec.ts')[0].tests[0];
          target.annotations[0].description = stale;
          target.results[0].annotations[0].description = stale;
        })
      ),
    /NOT VERIFIED reason changed/
  );
});

const STAGING_ONLY_FILE = 'full-school-ops-a.spec.ts';

test('rejects selfhost trials in gate [32] after their deliberate move to gate [71]', () => {
  const file = 'selfhost-headers.spec.ts';
  assert.equal(Object.hasOwn(EXPECTED_E2E_FILE_OUTCOMES, file), false);
  assert.equal(
    EXPECTED_E2E_TESTS.some(([manifestFile]) => manifestFile === file),
    false
  );
  assert.throws(
    () =>
      verifyPortalSecurityReport(
        mutate((report) => {
          report.suites.push({ title: file, file, specs: [], suites: [] });
        })
      ),
    /file inventory identity mismatch/,
    'a report from the separate browser lane cannot substitute for default discovery'
  );
  assert.throws(
    () => verifyPortalSecurityReport(mutate((report) => (report.stats.expected = 86))),
    /expected-pass total is 86/,
    'the stale combined-lane pass total must be refused'
  );
});

test('the staging-only full-school-ops-a journeys are not part of the gate [32] inventory', () => {
  // full-school-ops-a.spec.ts declares its journeys through declareListAJourney
  // (E2E_LIST_A_JOURNEYS=true, loopback APP_URL, seeded principals), so in this
  // gate it declares no test at all; the staging journey lane runs it.
  assert.equal(Object.hasOwn(EXPECTED_E2E_FILE_OUTCOMES, STAGING_ONLY_FILE), false);
  assert.equal(
    EXPECTED_E2E_TESTS.some(([manifestFile]) => manifestFile === STAGING_ONLY_FILE),
    false
  );
  assert.equal(
    EXPECTED_E2E_TESTS.some(([, , kind]) => kind === 'not_proven'),
    false,
    'no gate [32] manifest row admits a NOT_PROVEN skip'
  );
  const withStagingFile = (skippedTotal) =>
    mutate((report) => {
      const root = { title: STAGING_ONLY_FILE, file: STAGING_ONLY_FILE, specs: [], suites: [] };
      addManifestSpec(
        root,
        'Boarding custody transitions: not proven in the browser › NOT_PROVEN: BP-BOARDING-PLACE-001 placement',
        'not_proven'
      );
      report.suites.push(root);
      report.stats.skipped = skippedTotal;
    });
  assert.throws(
    () => verifyPortalSecurityReport(withStagingFile(66)),
    /skip total is 66/,
    'the pre-move 66-skip allocation must be refused'
  );
  assert.throws(
    () => verifyPortalSecurityReport(withStagingFile(61)),
    /file inventory identity mismatch/,
    'the staging-only file must not reappear in the gate [32] report'
  );
});

test('rejects a not-proven skip without its title marker or with an invented reason', () => {
  const skippedAuth = (report) =>
    fileSpecs(report, 'auth.spec.ts').find((spec) => spec.tests[0].status === 'skipped').tests[0];
  assert.ok(skippedAuth(validReport()), 'auth.spec.ts carries a pinned explicit skip');
  assert.throws(
    () =>
      verifyPortalSecurityReport(
        mutate((report) => {
          const target = skippedAuth(report);
          // A description-less NOT_PROVEN-shaped skip in a file whose row is not not_proven.
          for (const annotations of [target.annotations, target.results[0].annotations]) {
            delete annotations[0].description;
          }
        })
      ),
    /NOT VERIFIED reason changed/
  );
  assert.throws(
    () =>
      verifyPortalSecurityReport(
        mutate((report) => {
          const target = skippedAuth(report);
          target.annotations[0].description = 'NOT VERIFIED: vague';
          target.results[0].annotations[0].description = 'NOT VERIFIED: vague';
        })
      ),
    /NOT VERIFIED reason changed/
  );
  assert.throws(
    () =>
      verifyPortalSecurityReport(
        mutate((report) => {
          const target = skippedAuth(report);
          for (const annotations of [target.annotations, target.results[0].annotations]) {
            annotations[0].location.file = '/checkout/apps/portal/e2e/other.spec.ts';
          }
        })
      ),
    /skip did not originate in auth\.spec\.ts/
  );
});

test('rejects a reordered or partial composite skip reason', () => {
  assert.throws(
    () =>
      verifyPortalSecurityReport(
        mutate((report) => {
          const target = fileSpecs(report, 'ux-attendance-lowend-usability.spec.ts').find(
            (spec) => spec.tests[0].annotations.length === 2
          ).tests[0];
          target.annotations.reverse();
          target.results[0].annotations.reverse();
        })
      ),
    /NOT VERIFIED reason changed/
  );
  assert.throws(
    () =>
      verifyPortalSecurityReport(
        mutate((report) => {
          const target = fileSpecs(report, 'ux-accessibility-critical-journeys.spec.ts').find(
            (spec) => spec.tests[0].annotations.length === 2
          ).tests[0];
          target.annotations.pop();
          target.results[0].annotations.pop();
        })
      ),
    /annotation count changed/
  );
});

test('rejects an annotated pass whose pinned annotation or samples change', () => {
  assert.throws(
    () =>
      verifyPortalSecurityReport(
        mutate((report) => {
          const target = fileSpecs(report, 'bff-credential-canary.spec.ts')[0].tests[0];
          target.annotations[0].description = 'NOT VERIFIED: something else';
          target.results[0].annotations[0].description = 'NOT VERIFIED: something else';
        })
      ),
    /reason changed/
  );
  assert.throws(
    () =>
      verifyPortalSecurityReport(
        mutate((report) => {
          const target = fileSpecs(report, 'ux-responsive-layout.spec.ts').find(
            (spec) => spec.tests[0].status === 'expected'
          ).tests[0];
          target.annotations.pop();
          target.results[0].annotations.pop();
        })
      ),
    /responsive samples changed/
  );
  assert.throws(
    () =>
      verifyPortalSecurityReport(
        mutate((report) => {
          const target = fileSpecs(report, 'bff-credential-canary.spec.ts')[0].tests[0];
          target.results[0].annotations = [];
        })
      ),
    /test\/result annotations disagree/
  );
});

test('rejects an API probe that silently returns as passed', () => {
  assert.throws(
    () =>
      verifyPortalSecurityReport(
        mutate((report) => {
          const target = fileSpecs(report, 'security.spec.ts').find(
            (spec) => spec.tests[0].status === 'skipped'
          ).tests[0];
          target.status = 'expected';
          target.expectedStatus = 'passed';
          target.annotations = [];
          target.results[0].status = 'passed';
          target.results[0].annotations = [];
        })
      ),
    /security\.spec\.ts pass count/
  );
});

test('rejects missing, forged, or wrongly sourced API annotations', () => {
  for (const change of [
    (target) => target.annotations.pop(),
    (target) => target.results[0].annotations.pop(),
    (target) => {
      target.annotations[0].description = 'NOT VERIFIED: vague';
    },
    (target) => {
      target.results[0].annotations[1].location.file = '/tmp/not-the-helper.ts';
    },
  ]) {
    assert.throws(
      () =>
        verifyPortalSecurityReport(
          mutate((report) => {
            const target = fileSpecs(report, 'security.spec.ts').find(
              (spec) => spec.tests[0].status === 'skipped'
            ).tests[0];
            change(target);
          })
        ),
      /annotations|NOT VERIFIED|require-api\.ts|unrecognized/
    );
  }
});

test('rejects flaky outcomes and retried attempts', () => {
  assert.throws(
    () => verifyPortalSecurityReport(mutate((report) => (report.stats.flaky = 1))),
    /flaky-test total/
  );
  assert.throws(
    () =>
      verifyPortalSecurityReport(
        mutate((report) => {
          allSpecs(report)[0].tests[0].results.push({
            status: 'passed',
            retry: 1,
            errors: [],
            annotations: [],
          });
        })
      ),
    /one attempt/
  );
});

test('rejects unexpected results and report-level errors', () => {
  assert.throws(
    () => verifyPortalSecurityReport(mutate((report) => (report.stats.unexpected = 1))),
    /unexpected-test total/
  );
  assert.throws(
    () => verifyPortalSecurityReport(mutate((report) => report.errors.push({ message: 'fatal' }))),
    /report\.errors/
  );
});

test('rejects project, grep, grep-invert, shard, and flaky-policy mutations', () => {
  for (const change of [
    (report) => (report.config.projects[0].name = 'webkit'),
    (report) => (report.config.grep = { r: 'security' }),
    (report) => (report.config.grepInvert = { r: 'offline' }),
    (report) => (report.config.shard = { current: 1, total: 2 }),
    (report) => (report.config.failOnFlakyTests = false),
    (report) => (report.config.forbidOnly = false),
    (report) => (report.config.projects[0].retries = 1),
  ]) {
    assert.throws(() => verifyPortalSecurityReport(mutate(change)));
  }
});

test('rejects malformed and vacuous reports', () => {
  assert.throws(() => verifyPortalSecurityReport(null), /report must be an object/);
  assert.throws(
    () =>
      verifyPortalSecurityReport({ config: { projects: [] }, suites: [], errors: [], stats: {} }),
    /expected one Playwright project/
  );
});

test('CLI propagates exact valid and invalid report verdicts', () => {
  const directory = mkdtempSync(join(tmpdir(), 'brightpath-e2e-verifier-'));
  const reportPath = join(directory, 'report.json');
  const verifierPath = new URL('./verify-portal-security-report.mjs', import.meta.url);
  try {
    writeFileSync(reportPath, JSON.stringify(validReport()));
    const accepted = spawnSync(process.execPath, [verifierPath.pathname, reportPath], {
      encoding: 'utf8',
    });
    assert.equal(accepted.status, 0, accepted.stderr);
    assert.match(accepted.stdout, /binds 138 tests in 32 files/);

    const invalid = mutate((report) => {
      report.config.grep = { r: 'security' };
    });
    writeFileSync(reportPath, JSON.stringify(invalid));
    const rejected = spawnSync(process.execPath, [verifierPath.pathname, reportPath], {
      encoding: 'utf8',
    });
    assert.equal(rejected.status, 1);
    assert.match(rejected.stderr, /FAIL: portal E2E report/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
