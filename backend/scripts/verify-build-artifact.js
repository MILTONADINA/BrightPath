#!/usr/bin/env node

const { existsSync, readFileSync, readdirSync, statSync } = require('node:fs');
const { createRequire } = require('node:module');
const { extname, join, relative, resolve, sep } = require('node:path');
const { pathToFileURL } = require('node:url');
const { spawnSync } = require('node:child_process');

const MINIMUM_SOURCE_MODULES = 2500;

function walkFiles(root) {
  if (!existsSync(root)) return [];
  const files = [];
  const pending = [root];
  while (pending.length > 0) {
    const directory = pending.pop();
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const absolute = join(directory, entry.name);
      if (entry.isDirectory()) pending.push(absolute);
      else if (entry.isFile()) files.push(absolute);
    }
  }
  return files;
}

function emittedPath(sourceRoot, distRoot, sourceFile) {
  const sourceRelative = relative(sourceRoot, sourceFile);
  return join(distRoot, sourceRelative.replace(/\.(?:c|m)?tsx?$/, '.js'));
}

function isProductionTypeScript(file) {
  return (
    /\.(?:c|m)?tsx?$/.test(file) &&
    !file.endsWith('.d.ts') &&
    !file.endsWith('.spec.ts') &&
    // Mirrors tsconfig.build.json: repository contract tests are not emitted.
    !file.endsWith('.repo-contract.test.ts') &&
    !file.endsWith('.spec-helper.ts') &&
    // Mirrors tsconfig.build.json: test-only fixtures, harnesses and fakes.
    !/(?:fixtures?|\.spec-harness|\.fake)\.ts$/.test(file)
  );
}

function relativeRequireProblems(javascriptFiles) {
  const problems = [];
  let edges = 0;
  const literalRequire = /\brequire\(\s*['"](\.[^'"]+)['"]\s*\)/g;

  for (const file of javascriptFiles) {
    const source = readFileSync(file, 'utf8');
    const resolver = createRequire(pathToFileURL(file));
    for (const match of source.matchAll(literalRequire)) {
      edges += 1;
      try {
        resolver.resolve(match[1]);
      } catch {
        problems.push(
          `${relative(process.cwd(), file)} requires missing local artifact ${match[1]}`,
        );
      }
    }
  }
  return { edges, problems };
}

function verifyBuildArtifact({
  backendRoot = resolve(__dirname, '..'),
  minimumSourceModules = MINIMUM_SOURCE_MODULES,
} = {}) {
  const sourceRoot = join(backendRoot, 'src');
  const distRoot = join(backendRoot, 'dist');
  const errors = [];
  // tsconfig.build.json excludes src/**/testing/** (test-only support code) and
  // src/common/fixtures/adverse-persistence/** (a harness only specs import).
  const adversePersistence = ['common', 'fixtures', 'adverse-persistence'].join(
    sep,
  );
  const sourceFiles = walkFiles(sourceRoot)
    .filter(isProductionTypeScript)
    .filter(
      (file) => !relative(sourceRoot, file).split(sep).includes('testing'),
    )
    .filter(
      (file) =>
        !relative(sourceRoot, file).startsWith(adversePersistence + sep),
    );
  const javascriptFiles = walkFiles(distRoot).filter(
    (file) => extname(file) === '.js',
  );

  if (sourceFiles.length < minimumSourceModules) {
    errors.push(
      `scanned ${sourceFiles.length} production TypeScript modules; expected at least ${minimumSourceModules}`,
    );
  }

  for (const sourceFile of sourceFiles) {
    const outputFile = emittedPath(sourceRoot, distRoot, sourceFile);
    if (!existsSync(outputFile)) {
      errors.push(
        `missing emitted module ${relative(backendRoot, outputFile)} for ${relative(backendRoot, sourceFile)}`,
      );
    } else if (statSync(outputFile).size === 0) {
      errors.push(
        `emitted module is empty: ${relative(backendRoot, outputFile)}`,
      );
    }
  }

  const graph = relativeRequireProblems(javascriptFiles);
  errors.push(...graph.problems);

  return {
    ok: errors.length === 0,
    errors,
    sourceModules: sourceFiles.length,
    emittedModules: javascriptFiles.length,
    relativeEdges: graph.edges,
  };
}

function main() {
  const edgeGuard = spawnSync(
    process.execPath,
    [resolve(__dirname, '../../scripts/check-first-release-no-edge.mjs')],
    { stdio: 'inherit' },
  );
  if (edgeGuard.error || edgeGuard.status !== 0) {
    console.error('FAIL: first-release no-Edge build guard');
    process.exitCode = 1;
    return;
  }
  const result = verifyBuildArtifact();
  if (!result.ok) {
    console.error('FAIL: backend build artifact is incomplete:');
    for (const error of result.errors.slice(0, 25)) console.error(`  ${error}`);
    if (result.errors.length > 25) {
      console.error(`  ... ${result.errors.length - 25} more problem(s)`);
    }
    process.exitCode = 1;
    return;
  }
  console.log(
    `PASS: backend build artifact is complete (${result.sourceModules} source modules, ` +
      `${result.emittedModules} emitted modules, ${result.relativeEdges} local edges)`,
  );
}

if (require.main === module) main();

module.exports = { MINIMUM_SOURCE_MODULES, verifyBuildArtifact };
