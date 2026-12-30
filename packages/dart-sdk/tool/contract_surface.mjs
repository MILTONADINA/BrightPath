#!/usr/bin/env node

import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const HTTP_METHODS = new Set([
  'delete',
  'get',
  'head',
  'options',
  'patch',
  'post',
  'put',
  'trace',
]);

function fail(message) {
  throw new Error(message);
}

function slash(path) {
  return sep === '/' ? path : path.split(sep).join('/');
}

function walkDartSources(root, directory = join(root, 'lib'), includeParts = false) {
  const paths = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const absolute = join(directory, entry.name);
    if (entry.isSymbolicLink()) {
      fail(`generated Dart surface contains a symlink: ${slash(relative(root, absolute))}`);
    }
    if (entry.isDirectory()) {
      paths.push(...walkDartSources(root, absolute, includeParts));
    } else if (
      entry.isFile() &&
      entry.name.endsWith('.dart') &&
      (includeParts || !entry.name.endsWith('.g.dart'))
    ) {
      paths.push(slash(relative(root, absolute)));
    }
  }
  return paths.sort();
}

// Preserve legacy digest inputs while accounting for both SDKs and every part.
export function inspectDigestCoverage(root) {
  const absoluteRoot = resolve(root);
  const paths = walkDartSources(absoluteRoot, join(absoluteRoot, 'lib'), true);
  const mobile = join(absoluteRoot, 'mobile/lib');
  if (existsSync(mobile)) paths.push(...walkDartSources(absoluteRoot, mobile, true));
  const all = new Set(paths);
  const covered = [];
  const exclusions = [];
  for (const path of paths.sort()) {
    if (path.endsWith('.g.dart')) {
      if (!all.has(path.replace(/\.g\.dart$/, '.dart'))) {
        fail(`uncovered generated Dart part: ${path}`);
      }
      exclusions.push({ path, reason: path.startsWith('mobile/')
        ? 'Mobile build_runner part: byte-checked by scripts/mobile-dart-sdk.sh --check'
        : 'Legacy build_runner part: rebuilt and analyzed by tool/regenerate_contract_apis.sh' });
    } else if (path.startsWith('mobile/')) {
      exclusions.push({ path, reason: 'Mobile source: byte-checked by scripts/mobile-dart-sdk.sh --check' });
    } else {
      covered.push(path);
    }
  }
  return { covered, exclusions, total: paths.length };
}

function sha256(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

export function inspectOpenApi(specPath) {
  let document;
  try {
    document = JSON.parse(readFileSync(specPath, 'utf8'));
  } catch (error) {
    fail(`cannot parse canonical OpenAPI document ${specPath}: ${error.message}`);
  }

  const tags = new Set();
  let operationCount = 0;
  for (const [path, item] of Object.entries(document.paths ?? {})) {
    for (const [method, operation] of Object.entries(item ?? {})) {
      if (!HTTP_METHODS.has(method.toLowerCase())) continue;
      operationCount += 1;
      if (!Array.isArray(operation?.tags) || operation.tags.length === 0) {
        fail(`OpenAPI operation ${method.toUpperCase()} ${path} has no generator tag`);
      }
      for (const tag of operation.tags) {
        if (typeof tag !== 'string' || tag.length === 0) {
          fail(`OpenAPI operation ${method.toUpperCase()} ${path} has an invalid tag`);
        }
        tags.add(tag);
      }
    }
  }

  const schemas = document.components?.schemas;
  const schemaCount = schemas && typeof schemas === 'object'
    ? Object.keys(schemas).length
    : 0;
  if (operationCount === 0 || tags.size === 0 || schemaCount === 0) {
    fail(
      `canonical OpenAPI document is vacuous: ${operationCount} operations, ` +
        `${tags.size} tags, ${schemaCount} schemas`,
    );
  }

  return {
    operationCount,
    schemaCount,
    tagCount: tags.size,
  };
}

export function inspectSurface(root, openApiCounts) {
  const absoluteRoot = resolve(root);
  const paths = walkDartSources(absoluteRoot);
  const apiPaths = paths.filter((path) => /^lib\/src\/api\/[^/]+_api\.dart$/.test(path));
  const modelPaths = paths.filter((path) => /^lib\/src\/model\/[^/]+\.dart$/.test(path));
  const schemaModelPaths = modelPaths.filter((path) => path !== 'lib/src/model/date.dart');
  const required = [
    'lib/brightpath_api.dart',
    'lib/src/api.dart',
    'lib/src/serializers.dart',
  ];

  for (const path of required) {
    if (!paths.includes(path)) fail(`generated Dart surface is missing ${path}`);
  }
  for (const path of paths) {
    const absolute = join(absoluteRoot, path);
    if (lstatSync(absolute).size === 0) fail(`generated Dart source is empty: ${path}`);
  }

  if (apiPaths.length !== openApiCounts.tagCount) {
    fail(
      `generated API surface is partial: ${apiPaths.length} API files for ` +
        `${openApiCounts.tagCount} canonical OpenAPI tags`,
    );
  }
  if (schemaModelPaths.length < openApiCounts.schemaCount) {
    fail(
      `generated model surface is partial: ${schemaModelPaths.length} model files for ` +
        `${openApiCounts.schemaCount} canonical OpenAPI schemas`,
    );
  }

  const modelNames = new Set(modelPaths.map((path) => path.slice('lib/src/model/'.length)));
  const missingImports = [];
  for (const apiPath of apiPaths) {
    const source = readFileSync(join(absoluteRoot, apiPath), 'utf8');
    const pattern = /package:brightpath_api\/src\/model\/([^']+\.dart)/g;
    for (const match of source.matchAll(pattern)) {
      if (!modelNames.has(match[1])) missingImports.push(`${apiPath} -> ${match[1]}`);
    }
  }
  if (missingImports.length > 0) {
    fail(`generated APIs import missing models:\n${missingImports.sort().join('\n')}`);
  }

  const serializers = readFileSync(join(absoluteRoot, 'lib/src/serializers.dart'), 'utf8');
  const serializedModels = new Set(
    [...serializers.matchAll(/package:brightpath_api\/src\/model\/([^']+\.dart)/g)]
      .map((match) => match[1]),
  );
  const omittedFromSerializers = [...modelNames]
    .filter((name) => !serializedModels.has(name))
    .sort();
  if (omittedFromSerializers.length > 0) {
    fail(
      `generated serializers omit model sources:\n${omittedFromSerializers.join('\n')}`,
    );
  }

  return {
    apiCount: apiPaths.length,
    hashes: new Map(paths.map((path) => [path, sha256(join(absoluteRoot, path))])),
    modelCount: schemaModelPaths.length,
    paths,
    root: absoluteRoot,
    sourceCount: paths.length,
  };
}

// dart-dio 7.20.0 emits two known uncompilable shapes:
//   1. a nested BuiltValue object assigned directly to its FooBuilder field;
//   2. a non-constant scalar default assigned directly to a JsonObject query
//      parameter. Omitting that client-side default preserves the endpoint's
//      canonical server default and makes the optional signature compile.
// Normalize both deterministically as part of the pinned generation pipeline,
// never by hand-editing generated output.
export function normalizeBuiltValueAssignments(root) {
  const absoluteRoot = resolve(root);
  const modelDirectory = join(absoluteRoot, 'lib/src/model');
  const modelPaths = readdirSync(modelDirectory)
    .filter((name) => name.endsWith('.dart') && !name.endsWith('.g.dart'))
    .sort();
  const builtTypes = new Set();
  for (const name of modelPaths) {
    const source = readFileSync(join(modelDirectory, name), 'utf8');
    for (const match of source.matchAll(
      /abstract class\s+(\w+)[\s\S]{0,500}?implements[\s\S]{0,300}?Built<\s*\1\s*,/g,
    )) {
      builtTypes.add(match[1]);
    }
  }

  const assignment = /(final valueDes = serializers\.deserialize\([\s\S]*?\)\s+as\s+(\w+);\n)([ \t]*)result\.(\w+) = valueDes;/g;
  let replacementCount = 0;
  for (const name of modelPaths) {
    const path = join(modelDirectory, name);
    const before = readFileSync(path, 'utf8');
    const after = before.replace(
      assignment,
      (whole, deserialize, type, indent, field) => {
        if (!builtTypes.has(type)) return whole;
        replacementCount += 1;
        return `${deserialize}${indent}result.${field}.replace(valueDes);`;
      },
    );
    if (after !== before) writeFileSync(path, after);
  }

  const unresolved = [];
  for (const name of modelPaths) {
    const source = readFileSync(join(modelDirectory, name), 'utf8');
    for (const match of source.matchAll(assignment)) {
      if (builtTypes.has(match[2])) unresolved.push(`${name}: result.${match[4]}`);
    }
  }
  if (unresolved.length > 0) {
    fail(`nested BuiltValue assignments remain after normalization:\n${unresolved.join('\n')}`);
  }

  const apiDirectory = join(absoluteRoot, 'lib/src/api');
  const apiPaths = readdirSync(apiDirectory)
    .filter((name) => name.endsWith('.dart'))
    .sort();
  const jsonObjectScalarDefault = /(\bJsonObject\?\s+\w+)\s*=\s*(?:-?\d+(?:\.\d+)?|true|false)(\s*,)/g;
  let jsonDefaultCount = 0;
  for (const name of apiPaths) {
    const path = join(apiDirectory, name);
    const before = readFileSync(path, 'utf8');
    const after = before.replace(
      jsonObjectScalarDefault,
      (_whole, declaration, suffix) => {
        jsonDefaultCount += 1;
        return `${declaration}${suffix}`;
      },
    );
    if (after !== before) writeFileSync(path, after);
  }

  return {
    builtTypeCount: builtTypes.size,
    jsonDefaultCount,
    replacementCount,
  };
}

function differences(generated, target) {
  const generatedPaths = new Set(generated.paths);
  const targetPaths = new Set(target.paths);
  const missing = generated.paths.filter((path) => !targetPaths.has(path));
  const extra = target.paths.filter((path) => !generatedPaths.has(path));
  const stale = generated.paths.filter(
    (path) => targetPaths.has(path) && generated.hashes.get(path) !== target.hashes.get(path),
  );
  return { extra, missing, stale };
}

function renderDifferences({ extra, missing, stale }) {
  const lines = [];
  if (missing.length > 0) lines.push(`missing (${missing.length}):\n${missing.join('\n')}`);
  if (extra.length > 0) lines.push(`extra (${extra.length}):\n${extra.join('\n')}`);
  if (stale.length > 0) lines.push(`stale (${stale.length}):\n${stale.join('\n')}`);
  return lines.join('\n');
}

function inspectTarget(root) {
  const absoluteRoot = resolve(root);
  const paths = walkDartSources(absoluteRoot);
  return {
    hashes: new Map(paths.map((path) => [path, sha256(join(absoluteRoot, path))])),
    paths,
    root: absoluteRoot,
  };
}

export function verifySurface({ generatedRoot, specPath, targetRoot }) {
  const openApi = inspectOpenApi(specPath);
  const generated = inspectSurface(generatedRoot, openApi);
  const target = inspectTarget(targetRoot);
  const digestCoverage = inspectDigestCoverage(targetRoot);
  const diff = differences(generated, target);
  if (diff.missing.length || diff.extra.length || diff.stale.length) {
    fail(`committed legacy Dart SDK runtime surface is stale:\n${renderDifferences(diff)}`);
  }
  return { ...openApi, ...generated, digestCoverage };
}

function atomicCopy(source, destination) {
  mkdirSync(dirname(destination), { recursive: true });
  const temporary = join(
    dirname(destination),
    `.${destination.slice(destination.lastIndexOf(sep) + 1)}.${process.pid}.` +
      `${randomBytes(6).toString('hex')}.tmp`,
  );
  copyFileSync(source, temporary);
  renameSync(temporary, destination);
}

export function writeSurface({ generatedRoot, specPath, targetRoot }) {
  const openApi = inspectOpenApi(specPath);
  const generated = inspectSurface(generatedRoot, openApi);
  const target = inspectTarget(targetRoot);
  const diff = differences(generated, target);

  for (const path of generated.paths) {
    atomicCopy(join(generated.root, path), join(target.root, path));
  }
  for (const path of diff.extra) rmSync(join(target.root, path));
  const generatedModels = new Set(
    generated.paths.filter((path) => /^lib\/src\/model\/[^/]+\.dart$/.test(path)),
  );
  const targetModelDirectory = join(target.root, 'lib/src/model');
  for (const name of readdirSync(targetModelDirectory)) {
    if (!name.endsWith('.g.dart')) continue;
    const sourcePath = `lib/src/model/${name.replace(/\.g\.dart$/, '.dart')}`;
    if (!generatedModels.has(sourcePath)) rmSync(join(targetModelDirectory, name));
  }

  return verifySurface({ generatedRoot, specPath, targetRoot });
}

function parseArgs(argv) {
  const [mode, ...rest] = argv;
  if (!['check', 'normalize', 'write'].includes(mode)) {
    fail(
      'usage: node contract_surface.mjs <check|normalize|write> ' +
        '--spec PATH --generated DIR --target DIR',
    );
  }
  const values = {};
  for (let index = 0; index < rest.length; index += 2) {
    const flag = rest[index];
    const value = rest[index + 1];
    if (!['--generated', '--spec', '--target'].includes(flag) || !value) {
      fail(`invalid argument: ${flag ?? '<missing>'}`);
    }
    values[flag.slice(2)] = value;
  }
  const required = mode === 'normalize' ? ['generated'] : ['generated', 'spec', 'target'];
  for (const name of required) {
    if (!values[name]) fail(`missing --${name}`);
  }
  return { mode, ...values };
}

function main() {
  try {
    const args = parseArgs(process.argv.slice(2));
    if (args.mode === 'normalize') {
      const result = normalizeBuiltValueAssignments(args.generated);
      console.log(
        `Normalized ${result.replacementCount} nested BuiltValue assignments ` +
          `across ${result.builtTypeCount} generated model types and ` +
          `${result.jsonDefaultCount} invalid JsonObject scalar defaults`,
      );
      return;
    }
    const result = args.mode === 'write'
      ? writeSurface({
          generatedRoot: args.generated,
          specPath: args.spec,
          targetRoot: args.target,
        })
      : verifySurface({
          generatedRoot: args.generated,
          specPath: args.spec,
          targetRoot: args.target,
        });
    console.log(
      `PASS: legacy Dart SDK runtime surface has ${result.apiCount} APIs, ` +
        `${result.modelCount} models, and ${result.sourceCount} generated sources ` +
        `for ${result.operationCount} OpenAPI operations`,
    );
    console.log(`Digest coverage: ${result.digestCoverage.covered.length} covered, ` +
      `${result.digestCoverage.exclusions.length} explicitly excluded, ` +
      `${result.digestCoverage.total} Dart sources inventoried across lib/ and mobile/lib/`);
    for (const { path, reason } of result.digestCoverage.exclusions) {
      console.log(`Digest exclusion: ${path}: ${reason}`);
    }
  } catch (error) {
    console.error(`FAIL: ${error.message}`);
    process.exitCode = 1;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
