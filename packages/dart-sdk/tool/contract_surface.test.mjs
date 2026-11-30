#!/usr/bin/env node

import assert from 'node:assert/strict';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mkdtemp } from 'node:fs/promises';
import test from 'node:test';

import {
  inspectDigestCoverage,
  normalizeBuiltValueAssignments,
  verifySurface,
  writeSurface,
} from './contract_surface.mjs';

function source(name) {
  return `// AUTO-GENERATED\nclass ${name} {}\n`;
}

async function fixture() {
  const root = await mkdtemp(join(tmpdir(), 'brightpath-contract-surface-'));
  const generated = join(root, 'generated');
  const target = join(root, 'target');
  const spec = join(root, 'openapi.json');
  const files = new Map([
    ['lib/brightpath_api.dart', source('BrightpathApi')],
    ['lib/src/api.dart', source('ApiBarrel')],
    [
      'lib/src/api/alpha_api.dart',
      "import 'package:brightpath_api/src/model/alpha_dto.dart';\nclass AlphaApi {}\n",
    ],
    [
      'lib/src/api/beta_api.dart',
      "import 'package:brightpath_api/src/model/beta_dto.dart';\nclass BetaApi {}\n",
    ],
    ['lib/src/model/alpha_dto.dart', source('AlphaDto')],
    ['lib/src/model/beta_dto.dart', source('BetaDto')],
    ['lib/src/model/date.dart', source('Date')],
    [
      'lib/src/serializers.dart',
      [
        "import 'package:brightpath_api/src/model/alpha_dto.dart';",
        "import 'package:brightpath_api/src/model/beta_dto.dart';",
        "import 'package:brightpath_api/src/model/date.dart';",
        'class Serializers {}',
        '',
      ].join('\n'),
    ],
  ]);
  for (const [path, contents] of files) {
    mkdirSync(join(generated, path, '..'), { recursive: true });
    writeFileSync(join(generated, path), contents);
  }
  cpSync(generated, target, { recursive: true });
  writeFileSync(
    spec,
    `${JSON.stringify({
      openapi: '3.0.0',
      paths: {
        '/alpha': { get: { tags: ['Alpha'] } },
        '/beta': { post: { tags: ['Beta'] } },
      },
      components: { schemas: { AlphaDto: {}, BetaDto: {} } },
    })}\n`,
  );
  return { generated, root, spec, target };
}

test('an exact complete generated runtime surface passes', async (t) => {
  const item = await fixture();
  t.after(() => rmSync(item.root, { recursive: true, force: true }));
  const result = verifySurface({
    generatedRoot: item.generated,
    specPath: item.spec,
    targetRoot: item.target,
  });
  assert.equal(result.apiCount, 2);
  assert.equal(result.modelCount, 2);
});

test('digest coverage rejects an uncovered generated Dart part', async (t) => {
  const item = await fixture();
  t.after(() => rmSync(item.root, { recursive: true, force: true }));
  writeFileSync(join(item.target, 'lib/src/model/uncovered.g.dart'), '// generated\n');
  assert.throws(() => inspectDigestCoverage(item.target),
    /uncovered generated Dart part: lib\/src\/model\/uncovered.g.dart/);
});

test('digest coverage enumerates sources and gives every exclusion a reason', async (t) => {
  const item = await fixture();
  t.after(() => rmSync(item.root, { recursive: true, force: true }));
  writeFileSync(join(item.target, 'lib/src/model/alpha_dto.g.dart'), '// generated\n');
  mkdirSync(join(item.target, 'mobile/lib'), { recursive: true });
  writeFileSync(join(item.target, 'mobile/lib/mobile.dart'), source('Mobile'));
  writeFileSync(join(item.target, 'mobile/lib/mobile.g.dart'), '// generated\n');
  const coverage = inspectDigestCoverage(item.target);
  assert.equal(coverage.covered.length, 8);
  assert.equal(coverage.exclusions.length, 3);
  assert.equal(coverage.total, 11);
  assert.ok(coverage.exclusions.every(({ reason }) => reason.length > 0));
  writeFileSync(join(item.target, 'mobile/lib/uncovered.g.dart'), '// generated\n');
  assert.throws(() => inspectDigestCoverage(item.target),
    /uncovered generated Dart part: mobile\/lib\/uncovered.g.dart/);
});

test('a generator selecting only one API fails non-vacuity even when target matches it', async (t) => {
  const item = await fixture();
  t.after(() => rmSync(item.root, { recursive: true, force: true }));
  rmSync(join(item.generated, 'lib/src/api/beta_api.dart'));
  rmSync(join(item.target, 'lib/src/api/beta_api.dart'));
  assert.throws(
    () => verifySurface({ generatedRoot: item.generated, specPath: item.spec, targetRoot: item.target }),
    /generated API surface is partial: 1 API files for 2 canonical OpenAPI tags/,
  );
});

test('a generator omitting the model surface fails non-vacuity even when target matches it', async (t) => {
  const item = await fixture();
  t.after(() => rmSync(item.root, { recursive: true, force: true }));
  rmSync(join(item.generated, 'lib/src/model/beta_dto.dart'));
  rmSync(join(item.target, 'lib/src/model/beta_dto.dart'));
  assert.throws(
    () => verifySurface({ generatedRoot: item.generated, specPath: item.spec, targetRoot: item.target }),
    /generated model surface is partial: 1 model files for 2 canonical OpenAPI schemas/,
  );
});

test('a dropped committed API is rejected', async (t) => {
  const item = await fixture();
  t.after(() => rmSync(item.root, { recursive: true, force: true }));
  rmSync(join(item.target, 'lib/src/api/beta_api.dart'));
  assert.throws(
    () => verifySurface({ generatedRoot: item.generated, specPath: item.spec, targetRoot: item.target }),
    /missing \(1\):\nlib\/src\/api\/beta_api\.dart/,
  );
});

test('an extra committed API is rejected', async (t) => {
  const item = await fixture();
  t.after(() => rmSync(item.root, { recursive: true, force: true }));
  writeFileSync(join(item.target, 'lib/src/api/obsolete_api.dart'), source('ObsoleteApi'));
  assert.throws(
    () => verifySurface({ generatedRoot: item.generated, specPath: item.spec, targetRoot: item.target }),
    /extra \(1\):\nlib\/src\/api\/obsolete_api\.dart/,
  );
});

test('stale bytes in an otherwise complete API are rejected', async (t) => {
  const item = await fixture();
  t.after(() => rmSync(item.root, { recursive: true, force: true }));
  writeFileSync(join(item.target, 'lib/src/api/alpha_api.dart'), source('MutatedAlphaApi'));
  assert.throws(
    () => verifySurface({ generatedRoot: item.generated, specPath: item.spec, targetRoot: item.target }),
    /stale \(1\):\nlib\/src\/api\/alpha_api\.dart/,
  );
});

test('a dropped committed model is rejected', async (t) => {
  const item = await fixture();
  t.after(() => rmSync(item.root, { recursive: true, force: true }));
  rmSync(join(item.target, 'lib/src/model/alpha_dto.dart'));
  assert.throws(
    () => verifySurface({ generatedRoot: item.generated, specPath: item.spec, targetRoot: item.target }),
    /missing \(1\):\nlib\/src\/model\/alpha_dto\.dart/,
  );
});

test('a generated API import without its model is rejected', async (t) => {
  const item = await fixture();
  t.after(() => rmSync(item.root, { recursive: true, force: true }));
  const alpha = join(item.generated, 'lib/src/api/alpha_api.dart');
  writeFileSync(
    alpha,
    `${readFileSync(alpha, 'utf8')}import 'package:brightpath_api/src/model/missing_dto.dart';\n`,
  );
  assert.throws(
    () => verifySurface({ generatedRoot: item.generated, specPath: item.spec, targetRoot: item.target }),
    /generated APIs import missing models:[\s\S]*alpha_api\.dart -> missing_dto\.dart/,
  );
});

test('write synchronizes all generated sources, removes stale sources, and preserves build_runner parts', async (t) => {
  const item = await fixture();
  t.after(() => rmSync(item.root, { recursive: true, force: true }));
  rmSync(join(item.target, 'lib/src/model/beta_dto.dart'));
  writeFileSync(join(item.target, 'lib/src/api/obsolete_api.dart'), source('ObsoleteApi'));
  writeFileSync(join(item.target, 'lib/src/model/alpha_dto.g.dart'), '// build_runner output\n');
  writeFileSync(join(item.target, 'lib/src/model/obsolete_dto.g.dart'), '// stale build_runner output\n');
  writeSurface({ generatedRoot: item.generated, specPath: item.spec, targetRoot: item.target });
  assert.doesNotThrow(() =>
    verifySurface({ generatedRoot: item.generated, specPath: item.spec, targetRoot: item.target }),
  );
  assert.equal(readFileSync(join(item.target, 'lib/src/model/alpha_dto.g.dart'), 'utf8'), '// build_runner output\n');
  assert.throws(
    () => readFileSync(join(item.target, 'lib/src/model/obsolete_dto.g.dart'), 'utf8'),
    /ENOENT/,
  );
});

test('normalization repairs nested BuiltValue assignments without changing scalar assignments', async (t) => {
  const item = await fixture();
  t.after(() => rmSync(item.root, { recursive: true, force: true }));
  const nested = join(item.generated, 'lib/src/model/nested_dto.dart');
  writeFileSync(
    nested,
    [
      'abstract class NestedDto implements Built<NestedDto, NestedDtoBuilder> {',
      '  void decode(Serializers serializers, NestedDtoBuilder result) {',
      '    final valueDes = serializers.deserialize(value) as AlphaDto;',
      '    result.alpha = valueDes;',
      '    final scalarDes = serializers.deserialize(value) as String;',
      '    result.name = scalarDes;',
      '  }',
      '}',
      '',
    ].join('\n'),
  );
  const alpha = join(item.generated, 'lib/src/model/alpha_dto.dart');
  writeFileSync(
    alpha,
    'abstract class AlphaDto implements Built<AlphaDto, AlphaDtoBuilder> {}\n',
  );
  const result = normalizeBuiltValueAssignments(item.generated);
  const normalized = readFileSync(nested, 'utf8');
  assert.equal(result.replacementCount, 1);
  assert.match(normalized, /result\.alpha\.replace\(valueDes\);/);
  assert.match(normalized, /result\.name = scalarDes;/);
});

test('normalization removes invalid JsonObject defaults and leaves server defaults authoritative', async (t) => {
  const item = await fixture();
  t.after(() => rmSync(item.root, { recursive: true, force: true }));
  const api = join(item.generated, 'lib/src/api/alpha_api.dart');
  writeFileSync(
    api,
    [
      'Future<void> list({',
      '  JsonObject? page = 1,',
      '  JsonObject? limit = 50,',
      '  JsonObject? enabled = true,',
      '}) async {}',
      '',
    ].join('\n'),
  );
  const result = normalizeBuiltValueAssignments(item.generated);
  const normalized = readFileSync(api, 'utf8');
  assert.equal(result.jsonDefaultCount, 3);
  assert.match(normalized, /JsonObject\? page,/);
  assert.match(normalized, /JsonObject\? limit,/);
  assert.match(normalized, /JsonObject\? enabled,/);
  assert.doesNotMatch(normalized, /JsonObject\? \w+\s*=/);
});
