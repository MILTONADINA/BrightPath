// SEC-062 / INV-SEC-231. Docker-free, fail-closed check of the actual Caddy route tables.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve, relative } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const deploy = resolve(root, 'deploy');
const configs = readdirSync(deploy, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && /^Caddyfile(?:\.|$)/.test(entry.name))
  .map((entry) => resolve(entry.parentPath, entry.name))
  .sort();
const providers = ['auth', 'storage', 'rest', 'realtime', 'functions', 'graphql'];
const backendRequire = createRequire(resolve(root, 'backend/package.json'));
const yaml = createRequire(backendRequire.resolve('@nestjs/swagger'))('js-yaml');

// Parse line-oriented Caddy blocks, not comments or placeholder braces. Unsupported
// refusal syntax fails closed below; this is not a replacement Caddy adapter.
function parse(source) {
  const tree = { head: '', children: [] };
  const stack = [tree];
  for (const raw of source.split('\n')) {
    const head = raw.trim();
    if (!head || head.startsWith('#')) continue;
    if (head === '}') {
      assert.ok(stack.length > 1, 'unbalanced Caddy block');
      stack.pop();
      continue;
    }
    const block = head === '{' || head.endsWith(' {');
    const node = { head: block ? head.slice(0, -1).trim() : head, children: [] };
    stack.at(-1).children.push(node);
    if (block) stack.push(node);
  }
  assert.equal(stack.length, 1, 'unterminated Caddy block');
  return tree;
}

function regexp(head, negated) {
  const words = head.split(/\s+/);
  assert.equal(words.shift(), negated ? 'not' : 'path_regexp');
  if (negated) assert.equal(words.shift(), 'path_regexp');
  assert.equal(words.length, 2, 'expected a named, single RE2 expression');
  const pattern = words[1];
  const insensitive = pattern.startsWith('(?i)');
  const body = insensitive ? pattern.slice(4) : pattern;
  assert.ok(body.startsWith('^/'), 'provider expression must be anchored');
  // The admitted expressions use the shared JS/RE2 subset, with only a leading (?i).
  assert.doesNotMatch(body, /\(\?/);
  return new RegExp(body, insensitive ? 'i' : '');
}

function refusal(source, label) {
  const tree = parse(source);
  const sites = tree.children.filter(({ head }) => /^:|^https?:\/\//.test(head));
  assert.ok(sites.length > 0, `${label}: no public site`);
  return sites.map((site) => {
    assert.equal(site.children.filter(({ head }) => head === 'route').length, 1);
    assert.ok(!site.children.some(({ head }) => /^handle(?:_path)?\b/.test(head)),
      `${label}: a handle outside route can sort ahead of the refusal`);
    const route = site.children.find(({ head }) => head === 'route');
    assert.equal(route.children[0]?.head, '@provider_not_public',
      `${label}: missing first provider case-refusal matcher (SEC-062)`);
    const guard = route.children[0];
    assert.equal(guard.children.length, 2, 'refusal must not depend on method or headers');
    const positive = regexp(guard.children[0].head, false);
    const negative = regexp(guard.children[1].head, true);
    const handler = route.children[1];
    assert.equal(handler?.head, 'handle @provider_not_public');
    assert.deepEqual(handler.children, [{ head: 'respond "Not found" 404', children: [] }]);
    assert.ok(route.children.slice(2).some(({ head }) => head === 'handle'),
      'expected the real SPA catch-all after the refusal');
    return (path) => positive.test(path) && !negative.test(path);
  });
}

function cases(value) {
  return [...value].reduce((variants, letter) => variants.flatMap((prefix) =>
    /[a-z]/.test(letter) ? [prefix + letter, prefix + letter.toUpperCase()] : [prefix + letter]), ['']);
}

test('SEC-062 discovers the production and staging Caddyfiles without Docker', () => {
  assert.ok(configs.includes(resolve(deploy, 'selfhost/Caddyfile')));
  assert.ok(configs.includes(resolve(deploy, 'selfhost/staging/Caddyfile.staging')));
  console.log(`SEC-062 SWEEP Caddyfiles=${configs.map((file) => relative(root, file)).join(',')}`);
});

test('SEC-062 runs in the existing gate [71] Caddy regression harness', () => {
  const harness = readFileSync(resolve(deploy, 'selfhost/tests/regression.sh'), 'utf8');
  assert.match(harness, /^BINDING_TESTS="[^"\n]*\btest_sec062_provider_prefix_case\b[^"\n]*"/m);
  assert.match(harness, /test_sec062_provider_prefix_case\(\) \{\s*#[^\n]*\n\s*node --test --test-concurrency=3 "\$REPO_ROOT\/scripts\/selfhost-proxy-case\.test\.mjs"\s*\}/);
});

test('SEC-062 Envoy case variants already terminate in a no-challenge 404', () => {
  const model = yaml.load(readFileSync(resolve(deploy, 'selfhost/volumes/api/envoy/lds.template.yaml'), 'utf8'));
  const hosts = model.resources[0].filter_chains[0].filters[0].typed_config.route_config.virtual_hosts;
  assert.ok(hosts.length > 0);
  let checked = 0;
  for (const { routes } of hosts) {
    for (const { match } of routes) {
      assert.ok(typeof match.path === 'string' || typeof match.prefix === 'string');
      assert.notEqual(match.case_sensitive, false, 'unexpected case-insensitive Envoy route');
    }
    for (const provider of providers) {
      const canonical = `/${provider}/v1`;
      for (const prefix of cases(canonical).filter((variant) => variant !== canonical)) {
        for (const suffix of ['', '/', '/token', '/object/Bucket/Item']) {
          const path = prefix + suffix;
          const route = routes.find(({ match }) => match.path === path ||
            (match.prefix !== undefined && path.startsWith(match.prefix)));
          assert.equal(route?.direct_response?.status, 404, path);
          assert.equal(route.route, undefined, path);
          assert.equal(route.typed_per_filter_config['envoy.filters.http.basic_auth'].disabled, true, path);
          checked += 1;
        }
      }
    }
  }
  console.log(`SEC-062 SWEEP Envoy=deploy/selfhost/volumes/api/envoy/lds.template.yaml checked=${checked} mixed_case=404 no_basic_challenge=true`);
});

for (const file of configs) {
  const label = relative(root, file);
  test(`SEC-062 ${label}: every provider case is refused before routing or SPA fallback`, () => {
    const guards = refusal(readFileSync(file, 'utf8'), label);
    let checked = 0;
    for (const rejects of guards) {
      for (const provider of providers) {
        const canonical = `/${provider}/v1`;
        for (const prefix of cases(canonical)) {
          for (const suffix of ['', '/', '/token', '/object/Bucket/Item']) {
            const path = prefix + suffix;
            const publicCanonical = ['auth', 'storage'].includes(provider) &&
              prefix === canonical && suffix.startsWith('/');
            assert.equal(rejects(path), !publicCanonical, `${label}: ${path}`);
            checked += 1;
          }
        }
      }
      // Only provider prefix case is constrained; object identifiers and SPA
      // routes remain case-sensitive data, not inputs to a blanket lower-case rule.
      for (const path of ['/api/v1/health', '/portal/Auth', '/AUTH/v10/token',
        '/storage/v1x/object', '/functions/v12', '/other/auth/v1/token', '/assets/App.js']) {
        assert.equal(rejects(path), false, `${label}: overbroad refusal ${path}`);
      }
    }
    console.log(`SEC-062 CASES ${label} checked=${checked} canonical_auth_storage=preserved`);
  });
}
