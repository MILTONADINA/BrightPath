// F02: immutable upstream inputs and npm/pnpm production resolution must agree.
// Offline: source and lockfiles only, no daemon, credentials or running stack.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { URL } from 'node:url';

const root = new URL('../../../', import.meta.url);
const read = (file) => readFileSync(new URL(file, root), 'utf8');
const json = (file) => JSON.parse(read(file));
const pin = /^[^\s@]+:v?\d+(?:\.\d+)+(?:-alpine)?@sha256:[a-f0-9]{64}$/;
const floors = { 'cross-spawn': '7.1.1', dompurify: '3.5.1', 'websocket-driver': '0.8.3' };

function imageLines(file, source = read(file)) {
  const images = [];
  for (const line of source.split(/\r?\n/)) {
    if (/^\s*#/.test(line) || !/(?:^|[\s{,])(?:image|"image"|'image')\s*:/.test(line)) continue;
    // Support single-line scalars, including quotes and trailing YAML comments.
    // A declaration outside this subset fails instead of disappearing from the census.
    const match = line.match(
      /^[\t ]+(?:image|"image"|'image'):[\t ]*(?:"([^"\\]*)"|'([^']*)'|([^\s"'#>|&*!{[\]}]+))[\t ]*(?:#.*)?$/
    );
    assert.ok(match, `unsupported Compose image declaration: ${line}`);
    images.push(match[1] ?? match[2] ?? match[3]);
  }
  return images;
}

function fromLines(source) {
  return [...source.matchAll(/^[\t ]*FROM\b[^\r\n]*$/gim)].map(([line]) => {
    const match = line.match(
      /^[\t ]*FROM[\t ]+(?:--platform=[^\s\\]+[\t ]+)?([^\s\\]+)(?:[\t ]+AS[\t ]+([\w.-]+))?[\t ]*$/i
    );
    assert.ok(
      match && !match[1].startsWith('--'),
      `unsupported Dockerfile FROM directive: ${line}`
    );
    return match;
  });
}

function assertPin(image) {
  assert.match(image, pin, `not an immutable official image: ${image}`);
}

test('gate [71] registers the image pin suite with an executed non-empty floor', () => {
  const gates = read('scripts/ci-local-gates.sh');
  const start = gates.indexOf('hr; echo "[71] ');
  const end = gates.indexOf('hr; echo "[72] ', start);
  assert.ok(start > 0 && end > start, 'gate [71] boundaries exist');
  const section = gates.slice(start, end);
  const censusEnd = section.indexOf('node_test_floor ');
  assert.ok(censusEnd > 0, 'gate [71] executes node test floors');
  const result = spawnSync(
    'bash',
    ['-c', `set -uo pipefail\nfail=0\nhr(){ :; }\n${section.slice(0, censusEnd)}\nexit "$fail"`],
    {
      cwd: root,
      encoding: 'utf8',
    }
  );
  assert.equal(result.status, 0, `${result.stdout}${result.stderr}`);
  assert.match(
    section,
    /node_test_floor '[^'\n]+' deploy\/selfhost\/tests\/image-pins\.test\.mjs (?:[4-9]|\d{2,})\n\[ \$\? -ne 0 \] && fail=1/
  );
});

test('every third-party self-host image, including staging and optional profiles, is digest pinned', () => {
  const images = [
    'deploy/selfhost/docker-compose.yml',
    'deploy/selfhost/docker-compose.staging.yml',
  ].flatMap((file) => imageLines(file));
  assert.equal(images.length, 13, 'the image population must not silently shrink');
  for (const image of images) {
    if (image === 'brightpath-backend:selfhost') continue; // local build, no published registry artifact
    assertPin(image);
  }
  const envoys = images.filter((image) => image.startsWith('envoyproxy/envoy:'));
  assert.equal(envoys.length, 2);
  assert.equal(envoys[0], envoys[1], 'API gateway and loopback use the same immutable Envoy');
  const runtimes = images.filter((image) => image.startsWith('supabase/edge-runtime:'));
  assert.equal(runtimes.length, 2);
  assert.equal(runtimes[0], runtimes[1], 'runtime and cache warmer use the same immutable runtime');
});

test('the gate [71] backup runner accepts the immutable database image before Docker runs', () => {
  const runner = read('scripts/run-selfhost-backup-restore-proof.sh');
  const start = runner.indexOf('DB_IMAGE=$(awk');
  const end = runner.indexOf('if ! command -v docker', start);
  assert.ok(start > 0 && end > start, 'read-only image validation precedes Docker');
  const result = spawnSync('bash', ['-c', `set -uo pipefail\n${runner.slice(start, end)}`], {
    cwd: root,
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, `${result.stdout}${result.stderr}`);
});

test('a version tag without a digest or with a malformed digest is rejected', () => {
  for (const image of ['caddy:2.10.2-alpine', 'caddy:2.10.2-alpine@sha256:1234', 'caddy:latest']) {
    assert.throws(() => assertPin(image), assert.AssertionError);
  }
});

test('an additional quoted and commented Compose image cannot escape discovery', () => {
  const file = 'deploy/selfhost/docker-compose.yml';
  for (const value of [
    '"caddy:latest" # verifier counterexample',
    "'caddy:latest' # single quotes",
    'caddy:latest # plain scalar',
  ]) {
    const source = read(file).replace(
      'services:\n',
      `services:\n  unpinned-probe:\n    image: ${value}\n`
    );
    const images = imageLines(file, source);
    assert.equal(images.length, imageLines(file).length + 1);
    assert.equal(images[0], 'caddy:latest');
    assert.throws(() => images.forEach(assertPin), /not an immutable official image: caddy:latest/);
  }
});

test('an additional platform-qualified external FROM cannot escape discovery', () => {
  const source = read('backend/Dockerfile.selfhost');
  const from = fromLines(`${source}\nFROM --platform=linux/arm64 node:latest AS unpinned-probe\n`);
  assert.equal(from.length, 5);
  assert.equal(from[4][1], 'node:latest');
  assert.equal(from[4][2], 'unpinned-probe');
  assert.throws(() => assertPin(from[4][1]), /not an immutable official image: node:latest/);
});

test('Compose image discovery accepts quoted pins and refuses unsupported declarations', () => {
  const image =
    'caddy:2.10.2-alpine@sha256:4c6e91c6ed0e2fa03efd5b44747b625fec79bc9cd06ac5235a779726618e530d';
  for (const value of [image, `"${image}" # double quoted`, `'${image}' # single quoted`]) {
    const images = imageLines('', `services:\n  probe:\n    image: ${value}\n`);
    assert.deepEqual(images, [image]);
    images.forEach(assertPin);
  }
  for (const declaration of [
    '    image: >\n      caddy:latest',
    '  probe: { image: "caddy:latest" }',
    '    image: "caddy:latest',
  ]) {
    assert.throws(() => imageLines('', `services:\n${declaration}\n`), /unsupported Compose image/);
  }
});

test('FROM discovery accepts instruction variants and refuses unsupported forms', () => {
  for (const directive of [
    'FROM node:latest',
    '  from --platform=linux/arm64 node:latest as probe',
    'FROM\tnode:latest\tAS\tprobe',
    'FROM --platform=linux/arm64 node:latest AS probe\r',
  ]) {
    const stages = fromLines(`${directive}\n`);
    assert.equal(stages.length, 1);
    assert.equal(stages[0][1], 'node:latest');
    assert.throws(() => assertPin(stages[0][1]), /not an immutable official image/);
  }
  for (const directive of [
    'FROM --unsupported=linux/arm64 node:latest AS probe',
    'FROM \\\n  node:latest AS probe',
    'FROM',
  ]) {
    assert.throws(() => fromLines(`${directive}\n`), /unsupported Dockerfile FROM/);
  }
});

test('all three backend base stages share the scanned Node 24 digest', () => {
  const from = fromLines(read('backend/Dockerfile.selfhost'));
  assert.equal(from.length, 4, 'three external stages and one internal build stage');
  const external = from.filter((m) => m[1] !== 'deps');
  assert.deepEqual(
    external.map((m) => m[2]),
    ['deps', 'prod-deps', 'runtime']
  );
  for (const m of external) {
    assertPin(m[1]);
    assert.equal(
      m[1],
      'node:24.22.1-alpine@sha256:06d7adf3e0ef61a13f1d28682726366f97a15aa1888c934d3ecec86c33918b53'
    );
  }
});

test('backend npm production resolutions retain all five F02 own-layer fixes', () => {
  const backend = json('backend/package.json');
  const workspace = json('package.json');
  const lock = json('backend/package-lock.json');
  assert.equal(lock.lockfileVersion, 3);
  for (const [name, version] of Object.entries(floors)) {
    assert.equal(backend.overrides[name], version, `${name}: backend override`);
    assert.equal(workspace.pnpm.overrides[name], version, `${name}: workspace override`);
    const entries = Object.entries(lock.packages).filter(([path]) =>
      path.endsWith(`node_modules/${name}`)
    );
    assert.ok(entries.length > 0, `${name}: no locked production package`);
    assert.ok(
      entries.some(([, value]) => value.dev !== true),
      `${name}: only dev entries`
    );
    for (const [path, value] of entries) assert.equal(value.version, version, path);
  }
  const pnpm = read('pnpm-lock.yaml');
  assert.match(pnpm, /^ {2}cross-spawn: 7\.1\.1$/m);
  assert.match(pnpm, /^ {2}cross-spawn@7\.1\.1:$/m);
  assert.doesNotMatch(pnpm, /cross-spawn(?:@|: )7\.1\.0/);
});
