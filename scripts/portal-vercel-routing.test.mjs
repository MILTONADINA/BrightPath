// INV-SEC-142, INV-SEC-048, INV-SEC-078 / gate [29]. No provider or hosted calls.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer, request } from 'node:http';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

import {
  generatePortalVercelConfig,
  validateBackendOrigin,
} from './generate-portal-vercel-config.mjs';
import { auditPortalCsp } from './check-portal-csp.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (file) => readFileSync(resolve(root, file), 'utf8');
const template = JSON.parse(read('vercel.json'));
const fallback = JSON.parse(read('apps/portal/vercel.json'));
const origin = 'https://backend.example.invalid';
const effective = () => generatePortalVercelConfig(template, origin);

function headerRules(config) {
  return config.headers
    .map(({ source, headers }) => [
      source.replace('(.*)', '*'),
      headers.map(({ key, value }) => [key.toLowerCase(), value]).sort(),
    ])
    .sort();
}
function pagesRules(text) {
  const rules = [];
  for (const line of text.split('\n').filter(Boolean)) {
    if (!line.startsWith(' ')) rules.push([line, []]);
    else {
      const split = line.indexOf(':');
      rules
        .at(-1)[1]
        .push([line.slice(0, split).trim().toLowerCase(), line.slice(split + 1).trim()]);
    }
  }
  return rules.map(([path, headers]) => [path, headers.sort()]).sort();
}

function assertRoutes(config, backend) {
  assert.deepEqual(config.rewrites, [
    { source: '/api/(.*)', destination: `${backend}/api/$1` },
    { source: '/(.*)', destination: '/index.html' },
  ]);
}

test('effective root and fallback configurations route API before SPA with the full backend prefix', () => {
  assertRoutes(effective(), origin);
  assertRoutes(generatePortalVercelConfig(fallback, origin), origin);
  assert.equal(fallback.headers, undefined, 'root remains the only header layer');
});

test('generation resolves the supplied deployment-day origin, never a fixed backend host', () => {
  for (const backend of [
    origin,
    'https://another.example.invalid:8443',
    'http://127.0.0.1:32123',
  ]) {
    assertRoutes(generatePortalVercelConfig(template, backend), backend);
  }
  assert.equal(validateBackendOrigin(`${origin}/`), origin);
});

test('unset and malformed origins fail closed without echoing the supplied value', () => {
  for (const raw of [
    undefined,
    '',
    ' ',
    'ftp://example.invalid',
    'http://example.invalid',
    `${origin}/api/v1`,
    `${origin}?x=1`,
    `${origin}#x`,
    ['https://', 'user', ':', 'synthetic', '@example.invalid'].join(''),
    'https://EXAMPLE.invalid',
    `${origin}/../`,
  ]) {
    assert.throws(() => validateBackendOrigin(raw), /BACKEND_ORIGIN/);
  }
});

test('CLI writes parseable effective JSON and refuses unset origin and template overwrite', () => {
  const scratch = resolve(root, 'apps/portal/.vercel');
  mkdirSync(scratch, { recursive: true });
  const dir = mkdtempSync(join(scratch, 'portal-vercel-a2-'));
  const output = join(dir, 'vercel.json');
  const run = (args, env) =>
    spawnSync(process.execPath, ['scripts/generate-portal-vercel-config.mjs', ...args], {
      cwd: root,
      env,
      encoding: 'utf8',
    });
  try {
    const missing = run(['--output', output], {});
    assert.equal(missing.status, 1);
    assert.match(missing.stderr, /BACKEND_ORIGIN is required/);
    assert.deepEqual(readdirSync(dir), []);
    const invalidOrigin = 'http://must-not-appear.invalid/private';
    const invalid = run(['--output', output], { BACKEND_ORIGIN: invalidOrigin });
    assert.equal(invalid.status, 1);
    assert.match(invalid.stderr, /BACKEND_ORIGIN must be an HTTPS origin/);
    assert.equal(`${invalid.stdout}${invalid.stderr}`.includes(invalidOrigin), false);
    assert.deepEqual(readdirSync(dir), []);
    const success = run(['--output', output], { BACKEND_ORIGIN: origin });
    assert.equal(success.status, 0, success.stderr);
    const parsed = JSON.parse(readFileSync(output, 'utf8'));
    assertRoutes(parsed, origin);
    assert.deepEqual(headerRules(parsed), pagesRules(read('apps/portal/cloudflare/_headers')));
    assert.deepEqual(parsed, effective());
    const overwrite = run(['--output', 'vercel.json'], { BACKEND_ORIGIN: origin });
    assert.equal(overwrite.status, 1);
    assert.match(overwrite.stderr, /Refusing to overwrite/);
    assert.equal(run([], {}).status, 1);
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test('effective configuration preserves every Cloudflare header and the existing CSP floor', () => {
  const config = effective();
  assert.ok(config.headers.length >= 2);
  assert.deepEqual(headerRules(config), pagesRules(read('apps/portal/cloudflare/_headers')));
  assert.deepEqual(
    auditPortalCsp({
      authoritative: config,
      nonAuthoritative: [{ path: 'apps/portal/vercel.json', config: fallback }],
    }),
    []
  );
  assert.equal(config.buildCommand, template.buildCommand, 'typecheck/build gates remain intact');
});

test('order, prefix and header mutations are rejected by their assertions', () => {
  const reordered = effective();
  reordered.rewrites.reverse();
  assert.throws(() => assertRoutes(reordered, origin), assert.AssertionError);
  const stripped = effective();
  stripped.rewrites[0].destination = `${origin}/$1`;
  assert.throws(() => assertRoutes(stripped, origin), assert.AssertionError);
  const weakened = effective();
  weakened.headers[1].headers[0].value = 'invalid';
  assert.throws(
    () =>
      assert.deepEqual(headerRules(weakened), pagesRules(read('apps/portal/cloudflare/_headers'))),
    assert.AssertionError
  );
});

test('deployment instructions and build commands contain no obsolete public API URL setting', () => {
  const docs = [
    'docs/deployment/DEPLOYMENT_GUIDE.md',
    'docs/deployment/DOMAIN_SETUP.md',
    'docs/ops/SELFHOST_WEB.md',
    'deploy/selfhost/README.md',
    'docs/LAUNCH_RUNBOOK.md',
    'docs/LAUNCH_STATUS.md',
    'docs/frontend/API_CONTRACTS_EXPECTED.md',
  ];
  for (const file of docs)
    assert.doesNotMatch(read(file), /VITE_API_URL|VITE_API_BASE_URL|VITE_BACKEND_URL/, file);
  assert.doesNotMatch(read('scripts/ci-local-gates.sh'), /VITE_API_URL\s*=/);
  const guide = read(docs[0]);
  assert.match(guide, /BACKEND_ORIGIN/);
  assert.match(guide, /--local-config/);
  assert.match(guide, /deployment-day/i);
});

test('portal source cannot select a backend with an obsolete public URL setting', () => {
  function sources(dir) {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const file = join(dir, entry.name);
      if (entry.isDirectory())
        return ['tests', 'node_modules'].includes(entry.name) ? [] : sources(file);
      return /\.[jt]sx?$/.test(entry.name) && !/\.(test|spec)\.[jt]sx?$/.test(entry.name)
        ? [file]
        : [];
    });
  }
  const files = sources(resolve(root, 'apps/portal/src'));
  assert.ok(files.length > 500, 'source inventory must not be vacuous');
  for (const file of files)
    assert.doesNotMatch(
      readFileSync(file, 'utf8'),
      /import\.meta\.env(?:\.VITE_API_URL\b|\[\s*['"]VITE_API_URL['"]\s*\])|getEnv\(\s*['"]VITE_API_URL['"]/,
      file
    );
});

test('HTTP rehearsal of effective rewrites preserves method, query, CSRF, cookies, status and redirects', async (t) => {
  // A synthetic transport fixture, not a claim that an auth ceremony succeeded.
  const backend = createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    if (req.url === '/api/v1/redirect') {
      res.writeHead(307, { Location: '/login' }).end();
      return;
    }
    res.writeHead(401, {
      'Content-Type': 'application/json',
      'Set-Cookie': ['a=synthetic; HttpOnly; Path=/', 'b=synthetic; Path=/'],
    });
    res.end(
      JSON.stringify({
        method: req.method,
        url: req.url,
        cookie: req.headers.cookie,
        origin: req.headers.origin,
        csrf: req.headers['x-csrf-token'],
        body: Buffer.concat(chunks).toString(),
      })
    );
  });
  backend.listen(0, '127.0.0.1');
  await once(backend, 'listening');
  t.after(() => new Promise((done) => backend.close(done)));
  const config = generatePortalVercelConfig(template, `http://127.0.0.1:${backend.address().port}`);
  const edge = createServer((req, res) => {
    const path = req.url.split('?')[0];
    for (const rule of config.rewrites) {
      const match = new RegExp(`^${rule.source}$`).exec(path);
      if (!match) continue;
      const destination = rule.destination.replace('$1', () => match[1]);
      if (destination === '/index.html') {
        res.writeHead(200, { 'Content-Type': 'text/html' }).end('<!doctype html>synthetic SPA');
        return;
      }
      const upstream = request(
        destination + req.url.slice(path.length),
        { method: req.method, headers: { ...req.headers, host: new URL(destination).host } },
        (reply) => {
          res.writeHead(reply.statusCode, reply.headers);
          reply.pipe(res);
        }
      );
      upstream.on('error', () => res.writeHead(502).end());
      req.pipe(upstream);
      return;
    }
    res.writeHead(404).end();
  });
  edge.listen(0, '127.0.0.1');
  await once(edge, 'listening');
  t.after(() => new Promise((done) => edge.close(done)));
  const portal = `http://127.0.0.1:${edge.address().port}`;
  const response = await fetch(`${portal}/api/v1/auth/web/session?probe=1`, {
    method: 'POST',
    headers: { Cookie: 'probe=synthetic', Origin: portal, 'X-CSRF-Token': 'synthetic-csrf' },
    body: 'synthetic-body',
  });
  assert.equal(response.status, 401, 'API denial must not become SPA 200');
  assert.deepEqual(await response.json(), {
    method: 'POST',
    url: '/api/v1/auth/web/session?probe=1',
    cookie: 'probe=synthetic',
    origin: portal,
    csrf: 'synthetic-csrf',
    body: 'synthetic-body',
  });
  assert.deepEqual(response.headers.getSetCookie(), [
    'a=synthetic; HttpOnly; Path=/',
    'b=synthetic; Path=/',
  ]);
  const redirect = await fetch(`${portal}/api/v1/redirect`, { redirect: 'manual' });
  assert.equal(redirect.status, 307);
  assert.equal(redirect.headers.get('location'), '/login');
  const page = await fetch(`${portal}/portal/settings`);
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-type'), /text\/html/);
});
