#!/usr/bin/env node

// INV-CONTRACT-002: the complete runtime surface must reach byte comparison,
// even when its individual formatter arguments exceed the host's ARG_MAX.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const toolRoot = dirname(fileURLToPath(import.meta.url));
const sdkRoot = join(toolRoot, '..');
const script = readFileSync(join(toolRoot, 'regenerate_contract_apis.sh'), 'utf8');
const formatLine = script.match(/^dart format .+$/m)?.[0];
assert.ok(formatLine, 'the canonical script must invoke the Dart formatter');

function fixture(t) {
  const root = mkdtempSync(join(toolRoot, '.formatter-regression-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

function runFormat(generated, work) {
  const paths = readdirSync(join(generated, 'lib'), { recursive: true })
    .filter((path) => path.endsWith('.dart'))
    .map((path) => join(generated, 'lib', path));
  return spawnSync(
    'bash',
    [
      '-c',
      `set -euo pipefail\ngenerated_dir="$1"\nwork_dir="$2"\nshift 2\ngenerated_sources=("$@")\n${formatLine}`,
      'format-probe',
      generated,
      work,
      ...paths,
    ],
    {
      encoding: 'utf8',
    }
  );
}

test('the canonical formatter invocation stays bounded beyond ARG_MAX', (t) => {
  const root = fixture(t);
  const generated = join(root, `generated-${'x'.repeat(80)}`);
  mkdirSync(join(generated, 'lib'), { recursive: true });
  const paths = readdirSync(join(sdkRoot, 'lib'), { recursive: true })
    .filter((path) => path.endsWith('.dart') && !path.endsWith('.g.dart'))
    .map((path) => join(generated, 'lib', path));
  assert.ok(paths.length > 0, 'probe must include the actual generated runtime filenames');
  const argMax = Number(execFileSync('getconf', ['ARG_MAX'], { encoding: 'utf8' }).trim());
  assert.ok(argMax > 0);
  const corpus = `${paths.join('\n')}\n`;
  const oversized = corpus.repeat(Math.ceil((argMax * 2) / Buffer.byteLength(corpus)));
  writeFileSync(join(root, 'sources.txt'), oversized);
  assert.ok(Buffer.byteLength(oversized) > argMax);

  // This stand-in records argv only; no generated Dart sources are modified.
  const bin = join(root, 'bin');
  mkdirSync(bin);
  writeFileSync(join(bin, 'dart'), '#!/bin/bash\nprintf "%s\\n" "$@"\n', { mode: 0o755 });
  const result = spawnSync(
    'bash',
    [
      '-c',
      [
        'set -euo pipefail',
        'generated_dir="$1"',
        'work_dir="$2"',
        'generated_sources=()',
        'while IFS= read -r source; do generated_sources+=("$source"); done < "$work_dir/sources.txt"',
        formatLine,
      ].join('\n'),
      'argument-probe',
      generated,
      root,
    ],
    {
      encoding: 'utf8',
      env: { ...process.env, PATH: `${bin}:${process.env.PATH}` },
    }
  );
  const log = readFileSync(join(root, 'format.log'), 'utf8');
  assert.equal(result.status, 0, `${result.stderr}${log}`);
  assert.deepEqual(log.trim().split('\n'), ['format', join(generated, 'lib')]);
});

test('directory formatting is byte-identical to formatting each runtime source', (t) => {
  const root = fixture(t);
  const directory = join(root, 'directory');
  const individual = join(root, 'individual');
  const sources = new Map([
    ['lib/api.dart', "class Api{final Map<String,List<int>> values={'ids':[1,2,3]};}\n"],
    [
      'lib/src/model/nested.dart',
      'enum State{pending,complete}\nclass Nested{String name;Nested(this.name);}\n',
    ],
  ]);
  for (const [path, contents] of sources) {
    mkdirSync(dirname(join(directory, path)), { recursive: true });
    writeFileSync(join(directory, path), contents);
  }
  cpSync(directory, individual, { recursive: true });
  const result = runFormat(directory, root);
  assert.equal(
    result.status,
    0,
    `${result.stderr}${readFileSync(join(root, 'format.log'), 'utf8')}`
  );
  for (const [path, before] of sources) {
    execFileSync('dart', ['format', join(individual, path)]);
    const formatted = readFileSync(join(directory, path), 'utf8');
    assert.notEqual(formatted, before, `fixture must exercise formatting: ${path}`);
    assert.equal(formatted, readFileSync(join(individual, path), 'utf8'), path);
  }
});
