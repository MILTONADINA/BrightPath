// Feature 79 FR-010 (BP-BLUEPRINT-0424-001), INV-SEC-002, gate [29].
// The portal emits exactly one effective CSP from one authoritative layer; the
// target policy is profile-driven (FIRST_SCHOOL_PORTAL_V1: no provider origin)
// and Stripe is no longer mandatory. Each rule below is also mutation-proven:
// the conforming fixture passes, and one targeted mutation makes it fail.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  ACTIVE_PROFILE,
  CSP_ROLLOUT_STEP,
  PROFILE_CSP_ORIGINS,
  auditPortalCsp,
  auditTargetPolicy,
  auditTelemetryHosts,
} from './check-portal-csp.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (rel) => JSON.parse(readFileSync(path.join(ROOT, rel), 'utf8'));

const BACKEND = 'https://brightpath-backend-delta.vercel.app';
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
  mutated.headers = [{ source: '/(.*)', headers: [{ key: 'Content-Security-Policy', value: "default-src 'self'" }] }];
  const errors = auditPortalCsp({ authoritative: root, nonAuthoritative: [{ path: 'apps/portal/vercel.json', config: mutated }] });
  assert.ok(errors.some((e) => e.includes('only portal header layer')), errors.join('\n'));
});

test('FR-010 a second enforced CSP or a second report-only CSP fails', () => {
  for (const key of ['Content-Security-Policy', 'Content-Security-Policy-Report-Only']) {
    const doubled = withHeaders(root, (headers) => headers.push({ key, value: TARGET }));
    const errors = auditPortalCsp({ authoritative: doubled, nonAuthoritative });
    assert.ok(errors.some((e) => e.includes('expected exactly one')), `${key}: ${errors.join('\n')}`);
  }
});

test('FR-010 a policy scoped to a non-catch-all route fails', () => {
  const scoped = structuredClone(root);
  scoped.headers.find((r) => r.source === '/(.*)').source = '/never-requested-path/(.*)';
  const errors = auditPortalCsp({ authoritative: scoped, nonAuthoritative });
  assert.ok(errors.some((e) => e.includes('not a catch-all route')), errors.join('\n'));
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
    csp.value = csp.value.replace(' https://api.resend.com', '');
  });
  assert.deepEqual(auditPortalCsp({ authoritative: narrowed, nonAuthoritative }), []);

  const widened = withHeaders(root, (headers) => {
    const csp = headers.find((h) => h.key === 'Content-Security-Policy');
    csp.value = csp.value.replace("connect-src 'self'", "connect-src 'self' https://new-provider.example");
  });
  const errors = auditPortalCsp({ authoritative: widened, nonAuthoritative });
  assert.ok(errors.some((e) => e.includes('frozen step-5 legacy set')), errors.join('\n'));
});

test('FR-010 step 6 requires the enforced policy to be the profile-exact target and no report-only header', () => {
  const enforcedLegacy = auditPortalCsp({ authoritative: root, nonAuthoritative, rolloutStep: 6 });
  assert.notDeepEqual(enforcedLegacy, []);

  const switched = withHeaders(root, (headers) => {
    const i = headers.findIndex((h) => h.key === 'Content-Security-Policy-Report-Only');
    headers.splice(i, 1);
    headers.find((h) => h.key === 'Content-Security-Policy').value = TARGET;
  });
  assert.deepEqual(auditPortalCsp({ authoritative: switched, nonAuthoritative, rolloutStep: 6 }), []);
});

test('FR-010 browser telemetry hosts in any header file still fail', () => {
  assert.deepEqual(auditTelemetryHosts('x', JSON.stringify(root)), []);
  assert.notDeepEqual(auditTelemetryHosts('x', 'connect-src https://o1.ingest.sentry.io'), []);
});
