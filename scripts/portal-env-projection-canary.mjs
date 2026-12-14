#!/usr/bin/env node
/** SEC-072 / INV-SEC-234: unused public-prefixed inputs must not reach artifacts. */
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CLIENT_SURFACES, collectTargets, prepareBuildSource, scanSamples } from './secret-canary-scan.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(new URL('../apps/portal/package.json', import.meta.url));
const ts = require('typescript');
export const CANARY_NAME = 'VITE_ZZ_CANARY_SECRET';

/** Parse syntax, not comments/strings; computed env access also materializes the object. */
export function findWholeEnvAccesses(source, filename = 'source.ts') {
  const file = ts.createSourceFile(filename, source, ts.ScriptTarget.Latest, true);
  if (file.parseDiagnostics.length) throw new Error(`cannot parse ${filename}`);
  const findings = [];
  const isImportMeta = (node) => (ts.isParenthesizedExpression(node)
    || ts.isAsExpression(node) || ts.isTypeAssertionExpression(node)
    || ts.isNonNullExpression(node) || ts.isSatisfiesExpression(node))
    ? isImportMeta(node.expression)
    : ts.isMetaProperty(node) && node.keywordToken === ts.SyntaxKind.ImportKeyword;
  const visit = (node) => {
    const isEnv = (ts.isPropertyAccessExpression(node) && node.name.text === 'env' && isImportMeta(node.expression))
      || (ts.isElementAccessExpression(node) && isImportMeta(node.expression)
        && ts.isStringLiteral(node.argumentExpression) && node.argumentExpression.text === 'env');
    if (isEnv) {
      const parent = node.parent;
      if (!ts.isPropertyAccessExpression(node) || node.questionDotToken || !ts.isPropertyAccessExpression(parent)
        || parent.expression !== node || parent.questionDotToken) {
        findings.push(file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return findings;
}

export function sweepEnvAccesses(root = ROOT) {
  const findings = [];
  let files = 0;
  const walk = (directory) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      if (['node_modules', 'tests', '__tests__', 'dist'].includes(entry.name)) continue;
      const path = join(directory, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (/\.[cm]?[jt]sx?$/.test(entry.name) && !/\.(test|spec)\.|\.d\.ts$/.test(entry.name)) {
        files++;
        for (const line of findWholeEnvAccesses(readFileSync(path, 'utf8'), path)) {
          findings.push(`${relative(root, path)}:${line}`);
        }
      }
    }
  };
  for (const [directory, minimum] of [['apps/portal/src', 4000], ['packages/shared/src', 10]]) {
    const before = files;
    walk(join(root, directory));
    if (files - before < minimum) throw new Error(`undersized source root ${directory}`);
  }
  return { files, findings };
}

/** Scan every artifact (including binary bytes) and the transcript; never print canaries. */
export function checkCanaryOutput(artifact, transcript, canary) {
  const { samples, underscanned } = collectTargets([artifact], CLIENT_SURFACES.portal.min);
  const output = [...samples, { source: 'build log', content: transcript }];
  const values = scanSamples(output, [canary]);
  const names = output.filter((sample) => sample.content.includes(CANARY_NAME));
  return {
    pass: transcript.trim().length > 0 && underscanned.length === 0 && values.pass && names.length === 0,
    scanned: samples.length,
    underscanned,
    leaks: [...new Set([...values.leaks.map((leak) => leak.source), ...names.map((sample) => sample.source)])],
  };
}

export function runCanaryBuild() {
  const scratch = realpathSync(mkdtempSync(join(process.env.TMPDIR || tmpdir(), 'bp-sec072-')));
  try {
    // Existing source projection excludes every .env path, including examples.
    const source = prepareBuildSource(ROOT, join(scratch, 'source'));
    const artifact = join(scratch, 'dist');
    const canary = randomBytes(24).toString('hex');
    const build = spawnSync(process.execPath, [
      join(source, 'scripts/portal-production-build.mjs'), '--outDir', artifact, '--emptyOutDir',
    ], {
      cwd: source,
      env: {
        HOME: process.env.HOME,
        PATH: process.env.PATH,
        TMPDIR: process.env.TMPDIR,
        ...CLIENT_SURFACES.portal.env,
        [CANARY_NAME]: canary,
      },
      encoding: 'utf8',
      maxBuffer: 256 * 1024 * 1024,
    });
    if (build.status !== 0) {
      console.error(`portal-env-projection: FAIL build exited ${build.status ?? build.signal ?? 'without starting'}; no clean-bundle claim`);
      return 1;
    }
    const result = checkCanaryOutput(artifact, `${build.stdout ?? ''}\n${build.stderr ?? ''}`, canary);
    if (!result.pass) {
      for (const target of result.underscanned) console.error(`portal-env-projection: FAIL artifact ${target}`);
      console.error(`portal-env-projection: FAIL unused VITE canary name/value leaked into ${result.leaks.length} output file(s); scanned=${result.scanned}`);
      return 1;
    }
    console.log(`portal-env-projection: PASS production build; canary name/value absent from all ${result.scanned} artifact samples and build log`);
    return 0;
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

const invokedPath = process.argv[1] ? pathToFileURL(resolve(process.argv[1])).href : '';
if (invokedPath === import.meta.url) {
  try {
    let status = process.argv.includes('--source-only') ? 0 : runCanaryBuild();
    const sweep = sweepEnvAccesses();
    if (sweep.findings.length) {
      console.error(`portal-env-projection: FAIL whole-object/computed accesses: ${sweep.findings.join(', ')}`);
      status = 1;
    } else {
      console.log(`portal-env-projection: PASS source sweep; ${sweep.files} production files; 0 whole-object/computed env accesses`);
    }
    process.exitCode = status;
  } catch (error) {
    console.error(`portal-env-projection: FAIL ${error.message}`);
    process.exitCode = 1;
  }
}
