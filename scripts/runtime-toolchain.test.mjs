import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { assertDockerfileClassification, assertRuntimeToolchain, dockerfiles, exemptDockerfiles,
  instructions, trackedDockerfiles } from './check-runtime-toolchain.mjs';

const read = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const source = read('backend/Dockerfile.selfhost');
const cleanup = instructions(source).find(i => i.op === 'RUN' && i.value.startsWith('rm -r /usr/local/lib/node_modules/npm')).value;
const normalized = instructions(source).map(i => `${i.op} ${i.value}`).join('\n');

test('closed classification covers the current git ls-files Dockerfile set exactly', () => {
  const tracked = execFileSync('git', ['ls-files', '-z'], {
    encoding: 'utf8', maxBuffer: 256 * 1024 * 1024,
  }).split('\0')
    .filter(file => /(^|\/)Dockerfile[^/]*$/.test(file) && !file.endsWith('.dockerignore'));
  assert.deepEqual(trackedDockerfiles().sort(), tracked.sort());
  assert.deepEqual([...dockerfiles, ...Object.keys(exemptDockerfiles)].sort(), tracked.sort());
  assertDockerfileClassification(tracked);
  for (const reason of Object.values(exemptDockerfiles)) assert.ok(reason.length > 0);
});

test('an unclassified new Dockerfile path fails closed with its path', () => {
  assert.throws(() => assertDockerfileClassification([...trackedDockerfiles(), 'new/Dockerfile.runtime']),
    /Unclassified Dockerfile: new\/Dockerfile\.runtime/);
});

for (const file of dockerfiles) {
  test(`${file} ships pinned Node 24 without a package-manager toolchain`, () => {
    assertRuntimeToolchain(read(file));
  });
}

for (const [file, oldBase] of [
  ['deploy/selfhost/provider-edge/Dockerfile', 'node:24.22.1-alpine@sha256:06d7adf3e0ef61a13f1d28682726366f97a15aa1888c934d3ecec86c33918b53'],
  ['Dockerfile', 'node:20-alpine'],
]) {
  test(`${file} refuses deleted runtime removal`, () => {
    const mutant = instructions(read(file)).filter(i => !(i.op === 'RUN' && i.value === cleanup))
      .map(i => `${i.op} ${i.value}`).join('\n');
    assert.throws(() => assertRuntimeToolchain(mutant), /removal missing/);
  });
  test(`${file} refuses its previous vulnerable base`, () => {
    const currentBase = instructions(read(file)).find(i => i.op === 'FROM').value.split(' ')[0];
    assert.throws(() => assertRuntimeToolchain(read(file).replaceAll(currentBase, oldBase)), /Unapproved or unpinned base/);
  });
}

test('removing the guard fails closed', () => {
  assert.throws(() => assertRuntimeToolchain(normalized.replace(`RUN ${cleanup}`, '')), /removal missing/);
});

test('every manager directory and bin link must be removed', () => {
  const paths = cleanup.match(/\/(?:usr|opt)\/[^ ;]+/g);
  assert.equal(paths.length, 12);
  for (const path of paths) {
    const mutant = normalized.replace(`RUN ${cleanup}`, `RUN ${cleanup.replace(path, '/not-a-manager')}`);
    assert.throws(() => assertRuntimeToolchain(mutant), /removal missing/, path);
  }
});

test('comments and echo commands cannot masquerade as removal', () => {
  for (const fake of [`# RUN ${cleanup}`, `RUN echo '${cleanup}'`, `RUN true # ${cleanup}`]) {
    assert.throws(() => assertRuntimeToolchain(normalized.replace(`RUN ${cleanup}`, fake)), /removal missing/);
  }
});

test('later installs, copies, triggers and execution-environment changes are rejected', () => {
  for (const instruction of ['RUN npm install -g npm', 'COPY --from=deps /usr/local /usr/local',
    'ADD yarn.tar /opt', 'ONBUILD RUN corepack enable', 'ENV PATH=/app/node_modules/.bin:$PATH',
    'WORKDIR /usr/local', 'SHELL ["sh", "-c"]', 'VOLUME /usr/local']) {
    assert.throws(() => assertRuntimeToolchain(`${normalized}\n${instruction}`), /Instruction after runtime removal/);
  }
});

test('every external stage must use the approved immutable Node 24 base', () => {
  const pinned = instructions(source).find(i => i.op === 'FROM').value.split(' ')[0];
  for (const value of ['node:20-alpine', 'node:24.22.1-alpine', 'node:latest', 'alpine:latest',
    pinned.replace('24.24.0', '20.0.0'), pinned.replace(/.$/, '0')]) {
    assert.throws(() => assertRuntimeToolchain(source.replace(pinned, value)), /Unapproved or unpinned base/);
    assert.throws(() => assertRuntimeToolchain(`${normalized}\nFROM ${value}`), /Unapproved or unpinned base/);
  }
});

test('removal in a build stage does not protect a new final stage', () => {
  assert.throws(() => assertRuntimeToolchain(`${normalized}\nFROM deps AS unclean`), /removal missing/);
  assert.throws(() => assertRuntimeToolchain('RUN true'), /Missing runtime stage/);
});

test('runtime startup and health checks cannot invoke or reinstall managers', () => {
  for (const op of ['CMD', 'ENTRYPOINT', 'HEALTHCHECK CMD']) {
    for (const manager of ['npm', 'npx', 'corepack', 'yarn', 'yarnpkg', 'pnpm', 'pnpx']) {
      assert.throws(() => assertRuntimeToolchain(`${normalized}\n${op} ["${manager}", "start"]`), /Runtime invocation/);
    }
  }
});

test('logical instructions handle continuations and reject unparsed FROM syntax', () => {
  assertRuntimeToolchain(source.toLowerCase().replaceAll('node_options', 'NODE_OPTIONS')
    .replaceAll('node_env', 'NODE_ENV'));
  assert.throws(() => assertRuntimeToolchain(`${normalized}\nFROM`), /Unparsed Dockerfile/);
  assert.throws(() => assertRuntimeToolchain(`${normalized}\nFROM --platform=linux/arm64 node:latest`), /Unparsed FROM/);
});

test('gate 71 retains the nineteen-test floor and the specification clause', () => {
  assert.match(read('scripts/ci-local-gates.sh'), /node_test_floor 'runtime package-manager exclusion \(INV-SEC-264\)' scripts\/runtime-toolchain\.test\.mjs 19\n\[ \$\? -ne 0 \] && fail=1/);
  assert.match(read('docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md'), /### INV-SEC-264 — Every shipped Node runtime image MUST carry no package-manager toolchain/);
});
