// Feature 79 FR-010 (BP-BLUEPRINT-0424-001), INV-SEC-002, gate [29].
// The portal emits exactly one effective CSP from one authoritative layer; the
// target policy is profile-driven (FIRST_SCHOOL_PORTAL_V1: no provider origin)
// and Stripe is no longer mandatory. Each rule below is also mutation-proven:
// the conforming fixture passes, and one targeted mutation makes it fail.
import { mkdtempSync } from './test-temp-root.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  ACTIVE_PROFILE,
  CSP_ROLLOUT_STEP,
  PROFILE_CSP_ORIGINS,
  PUBLIC_PACKAGE_CDN_HOSTS,
  SUPABASE_PROJECT_ORIGIN,
  auditAttackerHostableSources,
  auditPortalCsp,
  auditTargetPolicy,
  auditTelemetryHosts,
  startPortalPolicyBuildServer,
} from './check-portal-csp.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (rel) => JSON.parse(readFileSync(path.join(ROOT, rel), 'utf8'));

const BACKEND = 'https://brightpath-backend-delta.vercel.app';
// INV-SEC-085: the tightened step-5 enforced policy, pinned exactly.
const ENFORCED =
  "default-src 'self'; script-src 'self' https://js.stripe.com; " +
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; " +
  `img-src 'self' data: https: blob:; connect-src 'self' ${SUPABASE_PROJECT_ORIGIN} ${BACKEND} ` +
  'https://api.stripe.com https://m.stripe.com https://checkout.stripe.com; ' +
  "frame-src 'self' https://js.stripe.com https://hooks.stripe.com; worker-src 'self' blob:; " +
  "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'; media-src 'self'; manifest-src 'self'";
const TARGET =
  "default-src 'self'; script-src 'self'; script-src-attr 'none'; " +
  "style-src 'self' 'sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU='; font-src 'self' data:; " +
  `img-src 'self' data: blob:; connect-src 'self' ${BACKEND}; frame-src 'self'; worker-src 'self'; ` +
  "manifest-src 'self'; media-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; " +
  "frame-ancestors 'none'";

function liveCsp(config, key) {
  return config.headers
    .flatMap((r) => r.headers.map((h) => ({ ...h, source: r.source })))
    .filter((h) => h.key.toLowerCase() === key);
}

function withHeaders(config, mutate) {
  const copy = structuredClone(config);
  mutate(copy.headers.find((r) => r.source === '/(.*)').headers, copy);
  return copy;
}

const root = readJson('vercel.json');
const portal = readJson('apps/portal/vercel.json');
const nonAuthoritative = [{ path: 'apps/portal/vercel.json', config: portal }];

test('FR-010 the checked-in portal header layers pass at the current rollout step', () => {
  assert.equal(CSP_ROLLOUT_STEP, 5);
  assert.deepEqual(auditPortalCsp({ authoritative: root, nonAuthoritative }), []);
});

test('FR-010 the root vercel.json ships the narrowed target as the single report-only policy', () => {
  const reportOnly = liveCsp(root, 'content-security-policy-report-only');
  assert.equal(reportOnly.length, 1);
  assert.equal(reportOnly[0].value, TARGET);
  assert.equal(liveCsp(root, 'content-security-policy').length, 1);
});

test('FR-010 apps/portal/vercel.json is not a second header layer', () => {
  assert.equal(portal.headers, undefined);
  const mutated = structuredClone(portal);
  mutated.headers = [
    { source: '/(.*)', headers: [{ key: 'Content-Security-Policy', value: "default-src 'self'" }] },
  ];
  const errors = auditPortalCsp({
    authoritative: root,
    nonAuthoritative: [{ path: 'apps/portal/vercel.json', config: mutated }],
  });
  assert.ok(
    errors.some((e) => e.includes('only portal header layer')),
    errors.join('\n')
  );
});

test('FR-010 a second enforced CSP or a second report-only CSP fails', () => {
  for (const key of ['Content-Security-Policy', 'Content-Security-Policy-Report-Only']) {
    const doubled = withHeaders(root, (headers) => headers.push({ key, value: TARGET }));
    const errors = auditPortalCsp({ authoritative: doubled, nonAuthoritative });
    assert.ok(
      errors.some((e) => e.includes('expected exactly one')),
      `${key}: ${errors.join('\n')}`
    );
  }
});

test('FR-010 a policy scoped to a non-catch-all route fails', () => {
  const scoped = structuredClone(root);
  scoped.headers.find((r) => r.source === '/(.*)').source = '/never-requested-path/(.*)';
  const errors = auditPortalCsp({ authoritative: scoped, nonAuthoritative });
  assert.ok(
    errors.some((e) => e.includes('not a catch-all route')),
    errors.join('\n')
  );
});

test('FR-010 the target is profile-driven: V1 lists no provider origin and Stripe is not mandatory', () => {
  assert.equal(ACTIVE_PROFILE, 'FIRST_SCHOOL_PORTAL_V1');
  assert.deepEqual([...PROFILE_CSP_ORIGINS.FIRST_SCHOOL_PORTAL_V1.providerOrigins], []);
  assert.deepEqual(auditTargetPolicy('t', TARGET, ACTIVE_PROFILE), []);
  assert.ok(!TARGET.includes('stripe.com'));
});

test('FR-010 broad Supabase, payment, SMS, email, social and analytics origins fail the target', () => {
  for (const origin of [
    'https://*.supabase.co',
    'https://js.stripe.com',
    'https://api.paystack.co',
    'https://api.africastalking.com',
    'https://api.resend.com',
    'https://graph.facebook.com',
    'https://us.i.posthog.com',
  ]) {
    const widened = TARGET.replace(`connect-src 'self'`, `connect-src 'self' ${origin}`);
    assert.notDeepEqual(auditTargetPolicy('t', widened, ACTIVE_PROFILE), [], origin);
  }
});

test('FR-010 unsafe, scheme-wide and reporting sources fail the target', () => {
  const cases = [
    TARGET.replace("style-src 'self'", "style-src 'self' 'unsafe-inline'"),
    TARGET.replace("script-src 'self'", "script-src 'self' 'unsafe-eval'"),
    TARGET.replace("img-src 'self' data: blob:", "img-src 'self' https:"),
    TARGET.replace("script-src 'self'", "script-src 'self' data:"),
    `${TARGET}; report-uri https://example.org/csp`,
    TARGET.replace("object-src 'none'", "object-src 'self'"),
    TARGET.replace("frame-ancestors 'none'", "frame-ancestors 'self' https://evil.example"),
  ];
  for (const policy of cases) {
    assert.notDeepEqual(auditTargetPolicy('t', policy, ACTIVE_PROFILE), [], policy);
  }
});

test('FR-010 an unknown release profile fails closed', () => {
  assert.notDeepEqual(auditTargetPolicy('t', TARGET, 'NO_SUCH_PROFILE'), []);
});

test('FR-010 the frozen step-5 enforced policy may narrow but never widen', () => {
  const narrowed = withHeaders(root, (headers) => {
    const csp = headers.find((h) => h.key === 'Content-Security-Policy');
    csp.value = csp.value.replace(' https://m.stripe.com', '');
  });
  assert.deepEqual(auditPortalCsp({ authoritative: narrowed, nonAuthoritative }), []);

  const widened = withHeaders(root, (headers) => {
    const csp = headers.find((h) => h.key === 'Content-Security-Policy');
    csp.value = csp.value.replace(
      "connect-src 'self'",
      "connect-src 'self' https://new-provider.example"
    );
  });
  const errors = auditPortalCsp({ authoritative: widened, nonAuthoritative });
  assert.ok(
    errors.some((e) => e.includes('frozen step-5 legacy set')),
    errors.join('\n')
  );
});

test('FR-010 step 6 requires the enforced policy to be the profile-exact target and no report-only header', () => {
  const enforcedLegacy = auditPortalCsp({ authoritative: root, nonAuthoritative, rolloutStep: 6 });
  assert.notDeepEqual(enforcedLegacy, []);

  const switched = withHeaders(root, (headers) => {
    const i = headers.findIndex((h) => h.key === 'Content-Security-Policy-Report-Only');
    headers.splice(i, 1);
    headers.find((h) => h.key === 'Content-Security-Policy').value = TARGET;
  });
  assert.deepEqual(
    auditPortalCsp({ authoritative: switched, nonAuthoritative, rolloutStep: 6 }),
    []
  );
});

test('FR-010 browser telemetry hosts in any header file still fail', () => {
  assert.deepEqual(auditTelemetryHosts('x', JSON.stringify(root)), []);
  assert.notDeepEqual(auditTelemetryHosts('x', 'connect-src https://o1.ingest.sentry.io'), []);
});

test('INV-SEC-085 the root vercel.json enforces the tightened policy exactly', () => {
  const enforced = liveCsp(root, 'content-security-policy');
  assert.equal(enforced.length, 1);
  assert.equal(enforced[0].value, ENFORCED);
  assert.deepEqual(auditAttackerHostableSources('vercel.json', enforced[0].value), []);
});

test('INV-SEC-085 the enforced policy admits no public package CDN and no wildcard Supabase host', () => {
  const value = liveCsp(root, 'content-security-policy')[0].value;
  for (const cdn of PUBLIC_PACKAGE_CDN_HOSTS) assert.ok(!value.includes(cdn), cdn);
  assert.ok(!value.includes('*'), value);
  assert.ok(
    SUPABASE_PROJECT_ORIGIN.endsWith('.supabase.co') && !SUPABASE_PROJECT_ORIGIN.includes('*')
  );
});

test('INV-SEC-085 re-adding a public CDN script host or a wildcard fetch host fails the gate', () => {
  const mutations = [
    ["script-src 'self'", "script-src 'self' https://cdn.jsdelivr.net", 'public package CDN'],
    ["script-src 'self'", "script-src 'self' https://unpkg.com", 'public package CDN'],
    ["connect-src 'self'", "connect-src 'self' https://*.supabase.co", 'wildcard host'],
    ["frame-src 'self'", "frame-src 'self' https://*.example.org", 'wildcard host'],
  ];
  for (const [from, to, reason] of mutations) {
    const widened = withHeaders(root, (headers) => {
      const csp = headers.find((h) => h.key === 'Content-Security-Policy');
      csp.value = csp.value.replace(from, to);
    });
    const errors = auditPortalCsp({ authoritative: widened, nonAuthoritative });
    assert.ok(
      errors.some((e) => e.includes(reason)),
      `${to}: ${errors.join('\n')}`
    );
    assert.ok(
      errors.some((e) => e.includes('frozen step-5 legacy set')),
      `${to}: ${errors.join('\n')}`
    );
  }
});

test('INV-SEC-085 the attacker-hostable rule also binds a step-6 enforced policy', () => {
  const errors = auditAttackerHostableSources(
    't',
    "default-src 'self'; script-src 'self' https://cdn.jsdelivr.net"
  );
  assert.ok(
    errors.some((e) => e.includes('public package CDN')),
    errors.join('\n')
  );
  assert.deepEqual(auditAttackerHostableSources('t', TARGET), []);
});

test('FR-009/FR-012 local build adapter uses canonical headers and refuses sensitive bytes/writes', async () => {
  const dist = mkdtempSync(path.join(tmpdir(), 'n08-portal-policy-'));
  writeFileSync(path.join(dist, 'index.html'), '<!doctype html><title>fixture</title>');
  const server = await startPortalPolicyBuildServer(dist);
  try {
    const response = await fetch(server.origin);
    assert.equal(response.status, 200);
    assert.equal(
      response.headers.get('content-security-policy'),
      liveCsp(root, 'content-security-policy')[0].value
    );
    assert.equal(response.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
    assert.equal(response.headers.get('x-frame-options'), 'DENY');
    for (const [url, method] of [
      ['/api/v1/synthetic', 'GET'],
      ['/storage/v1/object/sign/private?token=synthetic', 'GET'],
      ['/', 'POST'],
    ]) {
      const refused = await fetch(server.origin + url, { method });
      assert.ok(refused.status >= 400, `${method} ${url}`);
      assert.equal(refused.headers.get('cache-control'), 'no-store');
      assert.equal(await refused.text(), '');
    }
  } finally {
    await server.close();
  }
});
