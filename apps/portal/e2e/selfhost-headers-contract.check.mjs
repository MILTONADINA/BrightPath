import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';
import {
  HOST_CONFIGS,
  ROOT,
  SELFHOST_TARGET,
  policyErrors,
  portalHeaders,
  shellErrors,
} from '../../../scripts/selfhost-portal-policy.mjs';

for (const host of HOST_CONFIGS) {
  test(`T01 ${host}: exact step-5 report-only target and preserved enforced boundaries`, () => {
    assert.deepEqual(policyErrors(portalHeaders(readFileSync(resolve(ROOT, host), 'utf8'))), []);
  });
}

test('T01 production-built loading shell has no inline style or script', () => {
  assert.deepEqual(
    shellErrors(readFileSync(resolve(ROOT, 'apps/portal/dist/index.html'), 'utf8')),
    []
  );
});

test('T01 step-6 release response cannot retain unsafe-inline without a decision receipt', () => {
  assert.deepEqual(
    policyErrors(
      {
        'cross-origin-embedder-policy': 'credentialless',
        'content-security-policy': SELFHOST_TARGET,
      },
      6
    ),
    []
  );
  assert.match(
    policyErrors(
      {
        'cross-origin-embedder-policy': 'credentialless',
        'content-security-policy': SELFHOST_TARGET.replace(/'sha256-[^']+'/, "'unsafe-inline'"),
      },
      6
    ).join('\n'),
    /step 6 requires/
  );
});

test('T01 missing target, extra policy, weakened script/framing and nonce mutants are rejected', () => {
  const headers = {
    'cross-origin-embedder-policy': 'credentialless',
    'content-security-policy':
      "default-src 'self'; script-src 'self'; script-src-attr 'none'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self' blob:; frame-src 'none'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'; upgrade-insecure-requests",
    'content-security-policy-report-only': SELFHOST_TARGET,
  };
  assert.deepEqual(policyErrors(headers), []);
  for (const mutation of [
    { ...headers, 'content-security-policy-report-only': undefined },
    { ...headers, 'content-security-policy-report-only': `${SELFHOST_TARGET}, default-src *` },
    {
      ...headers,
      'content-security-policy': headers['content-security-policy'].replace(
        "script-src 'self'",
        "script-src 'self' 'unsafe-inline'"
      ),
    },
    {
      ...headers,
      'content-security-policy': headers['content-security-policy'].replace(
        "frame-ancestors 'none'",
        'frame-ancestors *'
      ),
    },
    {
      ...headers,
      'content-security-policy-report-only': SELFHOST_TARGET.replace(
        /'sha256-[^']+'/,
        "'nonce-build-constant'"
      ),
    },
  ])
    assert.notDeepEqual(policyErrors(mutation), []);
  assert.throws(
    () =>
      portalHeaders(
        '(portal_headers) {\n header Content-Security-Policy "a"\n header Content-Security-Policy "b"\n}\n'
      ),
    /duplicate/
  );
  assert.notDeepEqual(shellErrors('<style>body {color:red}</style>'), []);
});

test('T01 host-layer intersection and API COEP leakage cannot hide outside the portal snippet', () => {
  const source = readFileSync(resolve(ROOT, HOST_CONFIGS[0]), 'utf8');
  assert.throws(
    () => portalHeaders(`${source}\nheader Content-Security-Policy "default-src *"\n`),
    /outside portal_headers/
  );
  assert.throws(
    () =>
      portalHeaders(`${source}\nheader {\n  ?Cross-Origin-Embedder-Policy "credentialless"\n}\n`),
    /outside portal_headers/
  );
});

test('T02 built HTML, including noscript, has no external font stylesheet or preconnect', () => {
  const html = readFileSync(resolve(ROOT, 'apps/portal/dist/index.html'), 'utf8');
  assert.doesNotMatch(html, /fonts\.(?:googleapis|gstatic)\.com|load-fonts\.js/i);
  for (const [tag] of html.matchAll(/<link\b[^>]*rel="(?:stylesheet|preconnect)"[^>]*>/gi)) {
    assert.match(
      tag,
      /href="\/(?!\/)/,
      'every stylesheet/preconnect, including noscript, must be same-origin'
    );
  }
});

for (const host of HOST_CONFIGS) {
  test(`T02 ${host}: no unused Google font origins in any portal policy`, () => {
    const headers = portalHeaders(readFileSync(resolve(ROOT, host), 'utf8'));
    assert.doesNotMatch(JSON.stringify(headers), /fonts\.(?:googleapis|gstatic)\.com/i);
  });
}

test('T02 authoritative Vercel and Pages target policies contain no external font origins', () => {
  const root = JSON.parse(readFileSync(resolve(ROOT, 'vercel.json'), 'utf8'));
  const headers = root.headers.flatMap((route) => route.headers);
  const target = headers.filter((header) => header.key === 'Content-Security-Policy-Report-Only');
  assert.equal(target.length, 1);
  assert.doesNotMatch(target[0].value, /fonts\.(?:googleapis|gstatic)\.com/i);
  const pages = readFileSync(resolve(ROOT, 'apps/portal/cloudflare/_headers'), 'utf8');
  assert.ok(pages.includes(`Content-Security-Policy-Report-Only: ${target[0].value}`));
});

for (const host of HOST_CONFIGS) {
  test(`T03 ${host}: static portal matches root credentialless COEP, not the API`, () => {
    const root = JSON.parse(readFileSync(resolve(ROOT, 'vercel.json'), 'utf8'));
    const expected = root.headers
      .flatMap((route) => route.headers)
      .find((header) => header.key === 'Cross-Origin-Embedder-Policy')?.value;
    assert.equal(expected, 'credentialless');
    const source = readFileSync(resolve(ROOT, host), 'utf8');
    assert.equal(portalHeaders(source)['cross-origin-embedder-policy'], expected);
    const outside = source.replace(/^\(portal_headers\) \{\n[\s\S]*?^\}/m, '');
    assert.doesNotMatch(
      outside,
      /^\s*(?:header\s+)?\??Cross-Origin-Embedder-Policy\s+"/im,
      'COEP must not leak into proxied JSON API policy'
    );
  });
}
