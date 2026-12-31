/**
 * PREFLIGHT G5.5 (docs/release/V1_PREFLIGHT_EVIDENCE.md row G5.5 / 137):
 * the server-side census as HTTP requests against the BUILT release artifact.
 *
 * The artifact must already be built: `cd backend && npm run build`.
 *
 * Booted in THIS process the way the serverless deployment boots it:
 * `backend/dist/serverless.js` (the handler `backend/api/index.js`
 * re-exports), with its own NestFactory bootstrap and configureApp, behind a
 * node:http server bound to 127.0.0.1. Release-restricted runtime
 * (NODE_ENV=production), placeholder environment like
 * scripts/check-openapi-freshness.mjs, no real database (DATABASE_URL names a
 * closed localhost port), no docker, no network beyond localhost. The working
 * directory is a fresh empty directory, so no environment file is read.
 *
 * A production boot refuses to start without RELEASE_BUILD_ALLOWLIST_JSON:
 * startup totality requires every mounted handler to be a catalogue entry
 * (`RELEASE.CATALOGUE.REFUSED: MISSING_MAPPING=...`). The boot therefore names
 * the widest typed allowlist this runtime admits: every non-GENERIC_SYNC
 * catalogue entry whose binding the compiled graph serves, closed under its
 * dependencies. The release build exclusion (adr007-release-exclusion.helper)
 * unmounts every other handler. GENERIC_SYNC entries stay out: legacy generic
 * sync is refused in every runtime, and a mounted `POST /sync/:table` would
 * also capture static non-catalogued `/sync/*` paths.
 *
 * Census, derived from the built module graph read BEFORE the boot (the
 * exclusion deletes route metadata):
 *  - every compiled binding with no catalogue entry is requested over HTTP and
 *    answers `404 RELEASE.OPERATION.DISABLED` with the registered error member;
 *    the response is byte-identical to a path that never existed in any build
 *    apart from `meta`, which only echoes the caller's own request;
 *  - old clients of the catalogued legacy generic-sync bindings get the same;
 *  - every typed catalogue binding is mounted and is NOT that refusal (today:
 *    the ADR-007 containment 503, no boot policy installed).
 */
import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const BACKEND = resolve(ROOT, 'backend');
const DIST = resolve(BACKEND, 'dist');
const req = createRequire(resolve(BACKEND, 'package.json'));

assert.ok(
  existsSync(resolve(DIST, 'serverless.js')),
  `the release artifact is not built: ${DIST} (run \`npm run build\` in backend/)`,
);

/**
 * Census pins, measured on this tree's built artifact. A new compiled route
 * or catalogue entry changes them and must be reviewed here.
 */
// Batch 40: +2 deny-by-default routes (GET .../activation-offers, POST .../grants/:grantId/revoke;
// both in backend/release-catalogue-unmapped.baseline) and +6 typed F18 bindings (plan referrals,
// aid sponsorships, sponsor credits) in release-catalogue.entries.ts.
// BP-PAYMENT-REVERSAL-001: +1 typed binding (GET /finance/reversals, finance.reversal.list) moved
// from the unmapped baseline to the catalogue: non-catalogued 2804 -> 2803, typed 91 -> 92.
// BP-GLOBAL-AC-006 (subject effective dates): +2 typed read bindings (GET /academic/level-structures/in-force,
// GET /academic/subject-versions/in-force; academic.level_structure.in_force, academic.subject.in_force): typed 92 -> 94.
// BP-ENROLMENT-BATCH-001 (row 55, the separate enrolment batch): +5 typed bindings, new routes that were never
// in the unmapped baseline (enrolment.existing_batch.validate|commit|read|items|cancel): typed 94 -> 99.
// SEC-006 (INV-SEC-102): AuthDevController (POST /api/v1/auth/dev/assign-role, its only route) is no
// longer compiled into a release-restricted build, so that non-catalogued binding is absent: 2803 -> 2802.
// SEC-017 (75ee849c96): DELETE /api/v1/admin/test-data/cleanup is no longer
// registered in release-restricted builds: non-catalogued 2802 -> 2801.
// G2.1 catalogue slice B: +13 typed bindings moved from the unmapped baseline (versioned timetable draft, publish,
// view, withdraw and the policy, exception and utilization reads). POST drafts/:id/validate and
// PUT drafts/:id/entries stay unmapped: the save does not durably replay its intent.
// With SEC-017 and reference dispatch acceptance: non-catalogued 2801 -> 2788, typed 100 -> 113.
// Batch 71 / Amendment 4 OD-RUNTIME-4: six existing compiled routes become typed:
// POST /api/v1/release-authority/manifests/admit-artifact
// POST /api/v1/release-authority/manifests/admit-profile
// POST /api/v1/release-authority/manifests/transitions
// POST /api/v1/release-authority/manifests/recover
// GET /api/v1/release-authority/intents/:intentId
// POST /api/v1/platform/tenants/provision
// The three typed BFF ceremony bindings are not compiled in this BFF-disabled
// artifact; they are exercised by G3.3's full-surface graph instead.
// Batch 75: +3 typed bindings, all new compiled routes that were never non-catalogued in a release build:
// identity.invitation.reissue (BP-INVITATION-REISSUE-001), identity.recovery_link.issue
// (BP-IDENTITY-RECOVERY-ASSIST-001), asset.alert.list (BP-BLUEPRINT-0761-001, GET /api/v1/assets/stores/alerts):
// typed 119 -> 122; non-catalogued unchanged at 2782.
// INV-AUTHZ-156 / ADR-007 Amendment 6: the ten existing scheduler bindings
// (nine GET /internal/cron/* routes and GET /internal/jobs/drain) are now typed
// SCHEDULED_JOB / CONTROL_PLANE entries, not new compiled routes. The measured
// transfer is exactly non-catalogued 2782 -> 2772 and typed 122 -> 132; see
// docs/evidence/scheduler-census-20261213.md for the binding-by-binding proof.
// Combined landing, measured after npm run build: platform administrator invitation
// transfers one existing compiled binding to typed; security.lockouts.read adds one
// new compiled typed binding. BFF setup is absent from this BFF-disabled artifact.
// Non-catalogued 2772 -> 2771; typed 132 -> 134; probes and generic sync unchanged.
// Batch 79 (first-school activation), measured on fresh builds of origin/dev f2df2f0d68 and the batch head,
// binding by binding: three existing compiled bindings transfer from non-catalogued to typed
// (GET /api/v1/platform/tenants/:tenantId/activation-offers platform.tenant.activation_offers_read,
// POST /api/v1/platform/tenants/:tenantId/subscriptions platform.tenant.subscription_activate,
// POST /api/v1/schools/:organizationId/learner-onboarding learner.onboard.create) and two new compiled
// typed bindings are added (POST /api/v1/academic/calendar-years academic.year.create,
// POST /api/v1/release-authority/cohorts/changes release.authority.change_cohort). Nothing else moved:
// non-catalogued 2771 -> 2768; typed 134 -> 139; probes and generic sync unchanged.
// Batch 81 wave 3 (ce1c10935a, the twelve catalogued operations), measured on the built
// artifact: the twelve SchoolCapabilityGuard routes move from the unmapped baseline to the
// typed catalogue — attendance.policy.list/.current, attendance.commit.read,
// attendance.session.list/.read/.roster, enrolment.prerequisite.authorize with
// enrolment.prerequisite-policy.draft/.publish, and publication.grade.draft.save/.decide/.publish.
// Nothing else moved: non-catalogued 2768 -> 2756; typed 139 -> 151; probes and generic sync
// unchanged. The attendance reads' catalogue dependencies (attendance.session.open/.commit)
// were already typed, so the widest typed allowlist stays dependency-closed.
// Batch 85, measured on the built artifact of beb703c6ec. Five existing compiled bindings transfer
// from the unmapped baseline to the typed catalogue (f72f82cb42): GET /api/v1/auth/roles
// identity.self.roles.read, GET /api/v1/users/me/password-status identity.self.password_status.read,
// GET /api/v1/ops/signals/:journey operations.signal.journey.read,
// POST /api/v1/platform/tenants/:tenantId/restrictions platform.tenant.restrict and
// POST /api/v1/platform/tenants/:tenantId/restrictions/:restrictionId/lift
// platform.tenant.restriction_lift. Two new compiled typed bindings are added:
// GET /api/v1/academic-publication/policy/current publication.policy.current.read (route e51d45dcea,
// entry ed8da46331) and POST /api/v1/assets/stores/lots/quarantine-expired
// asset.stock.lot.quarantine_expired (86ec3c0dc9). Nothing else moved: non-catalogued 2756 -> 2751;
// typed 151 -> 158; probes and generic sync unchanged.
// 2026-12-23, measured at integration 3. Typed 158 -> 171: approver naming +3,
// operator drafts +3 and the grant-only teacher's assessment read +1 (integration
// 2), own profile and capability reads +2, progression policy rows +4 (pending
// registration). Non-catalogued 2751 -> 2748: the assessment read and the two
// shell reads are now typed.
// The two school capability grant routes (dev e686d7eb19) are typed: 171 -> 173.
// Wiring wave a2 adds eight typed bindings: 173 -> 181 (measured at integration 3).
// Pull request 983 unmounts the signal inventory draft route: 181 -> 180 (measured).
// Ledger BM-217, measured on the built artifact of dev: typed 158 -> 171. Three
// approver naming routes (pull request 965), two school capability routes (1003)
// and eight wave a2 routes, university programmes and participation definitions
// (1033). Non-catalogued, generic sync and probes are unchanged.
// Then 171 -> 187: the sixteen wave c1 routes (pull request 1071).
// Integration 6 (pull requests 983 and 1070, derived legacy rows), measured on the built artifact of
// the joined tree: typed 187 -> 192; non-catalogued 2751 -> 2750. Generic sync and probes unchanged.
// Integration 7 (integrations 3 and 6, staff admission, derived terms retire),
// measured on the built artifact of the joined tree: non-catalogued 2748, typed 198.
// Integration 6 on dev 0359a2d4a9, measured on the built artifact (wave a1 added typed routes without
// this pin): typed 192 -> 206; non-catalogued, generic sync and probes unchanged.
const NON_CATALOGUED_BINDINGS = 2748;
const GENERIC_SYNC_BINDINGS = 5;
// Integration 7 joined with integration 6 again, measured on the built artifact: typed 206 -> 212.
// J063 FR-027 mounts communication.capability.self.read: typed 212 -> 213 (join, not measured).
const TYPED_CATALOGUE_BINDINGS = 213;
const PROBE_BINDINGS = 2;

/** Placeholder environment (scripts/check-openapi-freshness.mjs), production. */
const PLACEHOLDER_ENV = {
  NODE_ENV: 'production',
  DATABASE_URL:
    'postgresql://census:census@127.0.0.1:1/census?connect_timeout=1',
  SUPABASE_URL: 'https://test.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'release-census-placeholder',
  SUPABASE_JWT_SECRET: 'release-census-placeholder-secret-32-characters',
  ENCRYPTION_KEY: 'release-census-placeholder-key-32-characters',
  EVENT_FEED_CURSOR_SECRET: 'release-census-placeholder-cursor-secret-32ch',
  FRONTEND_URL: 'http://localhost:8080',
};
/** Ambient variables that could select another runtime, surface or provider. */
const AMBIENT =
  /^(VERCEL|RELEASE_|BRIGHTPATH_|SUPABASE_|BFF_|SWAGGER_|SENTRY_|REDIS|MEILI|FIREBASE|PORT$)/;

const REQUEST_ID = '0b5e6f51-5a8e-4c43-9d6c-1f0e5c0a0001';
const PARAM_VALUE = '00000000-0000-4000-8000-000000000001';
const NEVER_BUILT = 'GET /api/v1/no-such-route-in-any-build';

/** The registered O-53-4 error member (release-enforce-answers.e2e.spec.ts). */
const DISABLED_ERROR = {
  code: 'RELEASE.OPERATION.DISABLED',
  message: 'This operation is not available.',
  message_key: 'error.release.not_available_for_school',
  correlation_id: REQUEST_ID,
  envelope_version: 1,
  retryable: false,
  retryability: 'never',
  reconciliation: 'none',
  client_transition: 'not_available_for_school',
  request_id: REQUEST_ID,
  user_key: 'errors.release.operation.disabled',
  next_action: 'CONTACT_ADMINISTRATOR',
};

function isRecord(value) {
  return typeof value === 'object' && value !== null;
}

/** Controllers of a module graph (imports, dynamic modules, forwardRefs). */
function walkModules(start, seen, controllers) {
  let mod = start;
  if (!mod) return;
  if (isRecord(mod) && typeof mod.forwardRef === 'function')
    mod = mod.forwardRef();
  if (isRecord(mod) && mod.module) {
    (mod.controllers ?? []).forEach((c) => controllers.add(c));
    (mod.imports ?? []).forEach((m) => walkModules(m, seen, controllers));
    mod = mod.module;
  }
  if (seen.has(mod) || (typeof mod !== 'function' && !isRecord(mod))) return;
  seen.add(mod);
  (Reflect.getMetadata('controllers', mod) ?? []).forEach((c) =>
    controllers.add(c),
  );
  (Reflect.getMetadata('imports', mod) ?? []).forEach((m) =>
    walkModules(m, seen, controllers),
  );
}

/** Every compiled HTTP binding of the built AppModule graph, with its handler. */
function builtBindings() {
  req('reflect-metadata');
  const { AppModule } = req(resolve(DIST, 'app.module.js'));
  const { discoverReleaseControllers } = req(
    resolve(DIST, 'release-catalogue/adr007-release-inventory.helper.js'),
  );
  const { handlerBindings } = req(
    resolve(DIST, 'release-catalogue/release-catalogue-binding.helper.js'),
  );
  const controllers = new Set();
  walkModules(AppModule, new Set(), controllers);
  const out = [];
  for (const d of discoverReleaseControllers(
    [...controllers].filter((c) => typeof c === 'function'),
  )) {
    for (const handler of d.handlers) {
      for (const binding of handlerBindings(d.metatype, handler)) {
        out.push({ binding, controller: d.metatype, handler });
      }
    }
  }
  return out.sort((a, b) => a.binding.localeCompare(b.binding));
}

/** Widest typed allowlist this runtime admits: compiled, dependency-closed. */
function widestTypedAllowlist(entries, compiled) {
  const byId = new Map(entries.map((e) => [e.catalogue_operation_id, e]));
  let ids = new Set(
    entries
      .filter(
        (e) => e.operation_class !== 'GENERIC_SYNC' && compiled.has(e.binding),
      )
      .map((e) => e.catalogue_operation_id),
  );
  for (;;) {
    const next = new Set(
      [...ids].filter((id) =>
        byId.get(id).dependencies.every((d) => ids.has(d)),
      ),
    );
    if (next.size === ids.size) return [...next].sort();
    ids = next;
  }
}

function concretePath(binding) {
  const path = binding.slice(binding.indexOf(' ') + 1);
  const concrete = path.replace(/:[A-Za-z_][A-Za-z0-9_]*/g, PARAM_VALUE);
  assert.doesNotMatch(
    concrete,
    /[:*{}()]/,
    `unmodelled path syntax in ${binding}`,
  );
  return concrete;
}

let server;
let base;
const sets = { nonCatalogued: [], genericSync: [], typed: [], probes: [] };
let allowlist = [];

test.before(async () => {
  for (const key of Object.keys(process.env))
    if (AMBIENT.test(key)) delete process.env[key];
  Object.assign(process.env, PLACEHOLDER_ENV);
  process.chdir(mkdtempSync(join(tmpdir(), 'brightpath-release-census-')));

  const compiled = builtBindings();
  const { RELEASE_CATALOGUE_ENTRIES } = req(
    resolve(DIST, 'release-catalogue/release-catalogue.entries.js'),
  );
  const { RELEASE_AUTHORITY_PROBE_KEY } = req(
    resolve(DIST, 'common/decorators/release-authority-probe.decorator.js'),
  );
  const isProbe = (r) =>
    Reflect.getMetadata(RELEASE_AUTHORITY_PROBE_KEY, r.handler) === true ||
    Reflect.getMetadata(RELEASE_AUTHORITY_PROBE_KEY, r.controller) === true;
  const classOf = new Map(
    RELEASE_CATALOGUE_ENTRIES.map((e) => [e.binding, e.operation_class]),
  );
  for (const r of compiled) {
    if (isProbe(r)) sets.probes.push(r);
    else if (!classOf.has(r.binding)) sets.nonCatalogued.push(r);
    else if (classOf.get(r.binding) === 'GENERIC_SYNC')
      sets.genericSync.push(r);
    else sets.typed.push(r);
  }
  allowlist = widestTypedAllowlist(
    RELEASE_CATALOGUE_ENTRIES,
    new Set(compiled.map((r) => r.binding)),
  );

  process.env.RELEASE_BUILD_ALLOWLIST_JSON = JSON.stringify(allowlist);
  const handler = req(resolve(DIST, 'serverless.js')).default;
  server = createServer((q, s) => {
    handler(q, s).catch((error) => {
      s.statusCode = 599;
      s.end(
        `BOOT FAILED: ${error instanceof Error ? error.message : String(error)}`,
      );
    });
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  await new Promise((done) => server?.close(done));
});

async function call(binding) {
  const method = binding.slice(0, binding.indexOf(' '));
  const path = concretePath(binding);
  const hasBody = method !== 'GET' && method !== 'HEAD';
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      'x-request-id': REQUEST_ID,
      ...(hasBody ? { 'content-type': 'application/json' } : {}),
    },
    body: hasBody ? '{}' : undefined,
  });
  const text = await res.text();
  let body = null;
  try {
    body = JSON.parse(text);
  } catch {
    body = null;
  }
  return { method, status: res.status, text, body, path };
}

/**
 * Why a response is not the registered disabled refusal (empty: it is). The
 * error member is compared exactly, so it carries no path, binding or
 * operation name; `meta` may hold only the caller's own method and path.
 */
function disabledFindings(res) {
  const findings = [];
  if (res.status !== 404) findings.push(`status ${res.status}`);
  if (!isRecord(res.body)) return [...findings, 'not JSON'];
  const { meta, ...rest } = res.body;
  if (
    JSON.stringify(rest) !==
    JSON.stringify({ success: false, data: null, error: DISABLED_ERROR })
  )
    findings.push('envelope');
  if (JSON.stringify(rest.error ?? {}).includes(res.path))
    findings.push('path in error');
  const metaKeys = Object.keys(meta ?? {}).sort();
  if (
    JSON.stringify(metaKeys) !== '["method","path","timestamp"]' ||
    meta.path !== res.path ||
    meta.method !== res.method
  )
    findings.push(`meta ${JSON.stringify(meta)}`);
  return findings;
}

test('G5.5 the built artifact boots release-restricted with the widest typed allowlist; the census sets are pinned', async () => {
  assert.equal(sets.nonCatalogued.length, NON_CATALOGUED_BINDINGS);
  assert.equal(sets.genericSync.length, GENERIC_SYNC_BINDINGS);
  assert.equal(sets.typed.length, TYPED_CATALOGUE_BINDINGS);
  assert.equal(sets.probes.length, PROBE_BINDINGS);
  // Typed bindings plus the probes are exactly what the allowlist admits.
  assert.equal(allowlist.length, TYPED_CATALOGUE_BINDINGS + PROBE_BINDINGS);
  const health = await call('GET /api/v1/health');
  assert.equal(health.status, 200, health.text);
});

test('G5.5 a path that never existed in any build answers the registered 404 RELEASE.OPERATION.DISABLED', async () => {
  const res = await call(NEVER_BUILT);
  assert.deepEqual(disabledFindings(res), []);
});

test('G5.5 every non-catalogued compiled binding answers 404 RELEASE.OPERATION.DISABLED over HTTP with the registered envelope', async () => {
  assert.equal(sets.nonCatalogued.length, NON_CATALOGUED_BINDINGS);
  const wrong = [];
  let refused = 0;
  for (const r of sets.nonCatalogued) {
    const findings = disabledFindings(await call(r.binding));
    if (findings.length === 0) refused += 1;
    else wrong.push(`${r.binding} -> ${findings.join('; ')}`);
  }
  console.log(
    `G5.5 HTTP census: non-catalogued=${sets.nonCatalogued.length} refused-404-disabled=${refused}`,
  );
  assert.deepEqual(wrong, []);
  assert.equal(refused, NON_CATALOGUED_BINDINGS);
});

test('G5.5 old clients of the catalogued legacy generic-sync bindings are refused with the same 404', async () => {
  assert.equal(sets.genericSync.length, GENERIC_SYNC_BINDINGS);
  for (const r of sets.genericSync)
    assert.deepEqual(
      [r.binding, disabledFindings(await call(r.binding))],
      [r.binding, []],
    );
});

test('G5.5 every typed catalogue binding is mounted and is not the disabled refusal', async () => {
  assert.equal(sets.typed.length, TYPED_CATALOGUE_BINDINGS);
  const answers = new Map();
  for (const r of sets.typed) {
    const res = await call(r.binding);
    const key = `${res.status} ${res.body?.error?.code ?? '-'}`;
    answers.set(key, [...(answers.get(key) ?? []), r.binding]);
  }
  console.log(
    'G5.5 typed answers:',
    [...answers].map(([k, v]) => `${k} x${v.length}`).join(', '),
  );
  assert.equal(
    [...answers.keys()].some((k) => k.includes(DISABLED_ERROR.code)),
    false,
  );
  // Today no boot policy is installed: the ADR-007 containment answers first.
  assert.deepEqual([...answers.keys()], ['503 RELEASE_AUTHORITY_UNAVAILABLE']);
});
