#!/usr/bin/env node
/**
 * INV-VERIFY-038 — inventory every ratchet-maintenance entry point, including
 * alternate proposal modes and helper CLIs that do not spell `--update`.
 * Shared protection is established from an imported, executable call — a
 * comment, string, or unused import is not a guard.
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, relative, resolve } from 'node:path';
import ts from 'typescript';

const NATIVE_MARKER = 'INV-VERIFY-038-SHRINK-ONLY';
const SELF_PATH = 'scripts/check-ratchet-maintenance-policy.mjs';
const PROPOSAL_PROOF = 'scripts/ratchet-bootstrap-proposals.test.mjs';
const MIN_REGISTERED_RATCHETS = 23;
const FLAG_MODES = Object.freeze([
  '--update',
  '--print-baseline',
  '--snapshot-head',
  '--propose',
]);
const INVENTORY_IGNORES = new Set([
  '.agents',
  '.dart_tool',
  '.git',
  '.next',
  '.pnpm-store',
  '.symlinks',
  '.turbo',
  'Pods',
  'ephemeral',
  'build',
  'coverage',
  'dist',
  'node_modules',
  'playwright-report',
  'test-results',
  'worktrees',
]);
const PYTHON_ANALYZER = 'scripts/ratchet-maintenance-python-analyzer.py';
const GUARDED_WRITER_IMPLEMENTATIONS = new Set([
  'scripts/shrink-only-ratchet.mjs',
  'scripts/shrink_only_ratchet.py',
]);
const BASELINE_NAME = /baseline|ratchet|allowance|debt/i;
const FS_MODULES = new Set(['fs', 'node:fs', 'fs/promises', 'node:fs/promises']);
const FS_MUTATOR_TARGET = new Map([
  ['appendFile', 0], ['appendFileSync', 0], ['chmod', 0], ['chmodSync', 0],
  ['chown', 0], ['chownSync', 0], ['copyFile', 1], ['copyFileSync', 1],
  ['cp', 1], ['cpSync', 1], ['createWriteStream', 0],
  ['lchmod', 0], ['lchmodSync', 0], ['lchown', 0], ['lchownSync', 0],
  ['link', 1], ['linkSync', 1], ['lutimes', 0], ['lutimesSync', 0],
  ['mkdir', 0], ['mkdirSync', 0], ['mkdtemp', 0], ['mkdtempSync', 0],
  ['open', 0], ['openSync', 0], ['rename', 1], ['renameSync', 1],
  ['rm', 0], ['rmSync', 0], ['rmdir', 0], ['rmdirSync', 0],
  ['symlink', 1], ['symlinkSync', 1], ['truncate', 0], ['truncateSync', 0],
  ['unlink', 0], ['unlinkSync', 0], ['utimes', 0], ['utimesSync', 0],
  ['writeFile', 0], ['writeFileSync', 0],
]);

const REGISTRY = Object.freeze({
  'scripts/assertion-free-spec-ratchet.sh': {
    strategy: 'delegate',
    delegate: 'scripts/shrink-only-ratchet-cli.mjs',
    modes: ['--update'],
  },
  'scripts/check-applied-schema-deps.mjs': {
    strategy: 'shared', helper: 'updateShrinkOnlyRatchet', modes: ['--update'],
  },
  'scripts/check-behavioural-proofs.mjs': {
    strategy: 'shared', helper: 'updateShrinkOnlyRatchet', modes: ['--update'],
  },
  'scripts/check-browser-supabase-resolved-errors.mjs': {
    strategy: 'shared', helper: 'updateShrinkOnlyRatchet', modes: ['--update'],
    proposalModes: ['--print-baseline'], proposalProof: PROPOSAL_PROOF,
  },
  'scripts/check-cross-surface-source-proofs.mjs': {
    strategy: 'shared', helper: 'updateShrinkOnlyRatchet', modes: ['--update'],
  },
  'scripts/check-domain-persistence-contract.mjs': {
    strategy: 'native', modes: ['--write-baseline'],
    proof: 'scripts/check-domain-persistence-contract.test.mjs',
  },
  'scripts/check-endpoint-dto-binding.mjs': {
    strategy: 'shared', helper: 'updateShrinkOnlyRatchet', modes: ['--update'],
  },
  'scripts/check-flutter-async-test-waits.mjs': {
    strategy: 'proposal', modes: [],
    proposalModes: ['--print-baseline'], proposalProof: PROPOSAL_PROOF,
  },
  'scripts/check-guard-preservation.mjs': {
    strategy: 'shared', helper: 'updateShrinkOnlyRatchet', modes: ['--update'],
  },
  'scripts/check-mutation-score.mjs': {
    // Rise-only (a score may not drop): the mirror of shrink-only, through the
    // shared helper's compareRatioFloor comparator.
    strategy: 'shared', helper: 'updateShrinkOnlyRatchet', modes: ['--record'],
    proof: 'scripts/check-mutation-score.test.mjs',
  },
  'scripts/check-openapi-response-schemas.mjs': {
    strategy: 'shared', helper: 'updateShrinkOnlyRatchet', modes: ['--update'],
    proof: 'scripts/check-openapi-response-schemas.test.mjs',
  },
  'scripts/check-portal-money-currency.mjs': {
    strategy: 'shared', helper: 'updateShrinkOnlyRatchet', modes: ['--update'],
  },
  'scripts/check-release-catalogue.mjs': {
    // Writes the unmapped-route baseline itself, but only after refusing when
    // a new unmapped route exists (--tighten refused: N new unmapped route(s)).
    strategy: 'native', modes: ['--tighten'],
    proof: 'scripts/check-release-catalogue-unmapped.test.mjs',
  },
  'scripts/check-semgrep-errors.py': {
    strategy: 'native', modes: ['--update'],
    proof: 'scripts/tests/semgrep-gates-regression.sh',
    proposalModes: ['--propose'], proposalProof: PROPOSAL_PROOF,
  },
  'scripts/check-skip-ratchet.mjs': {
    strategy: 'shared', helper: 'updateShrinkOnlyRatchet', modes: ['--update'],
    proof: 'scripts/check-skip-ratchet.test.mjs',
  },
  'scripts/check-spec-traceability.mjs': {
    strategy: 'shared', helper: 'updateShrinkOnlyRatchetBundle', modes: ['--update'],
  },
  'scripts/check-supabase-advisor.mjs': {
    strategy: 'shared', helper: 'updateShrinkOnlyRatchet', modes: ['--update'],
  },
  'scripts/check-tenancy-invariants.mjs': {
    strategy: 'shared', helper: 'updateShrinkOnlyRatchet', modes: ['--update'],
  },
  'scripts/check-web-mui-only.mjs': {
    strategy: 'shared', helper: 'updateShrinkOnlyRatchet', modes: ['--update'],
    proposalModes: ['--snapshot-head'], proposalProof: PROPOSAL_PROOF,
  },
  'scripts/check-wire-contract-roundtrip.mjs': {
    strategy: 'shared', helper: 'updateShrinkOnlyRatchet', modes: ['--update'],
    proof: 'scripts/check-wire-contract-roundtrip.test.mjs',
  },
  'scripts/portal-floating-promises-ratchet.mjs': {
    strategy: 'shared', helper: 'updateShrinkOnlyRatchet', modes: ['--update'],
  },
  'scripts/portal-typecheck-diagnostics.mjs': {
    strategy: 'shared', helper: 'updateShrinkOnlyRatchetBundle', modes: ['update-pair'],
  },
  'scripts/portal-typecheck-ratchet.sh': {
    strategy: 'delegate',
    delegate: 'scripts/portal-typecheck-diagnostics.mjs',
    modes: ['--update'],
    proof: 'scripts/portal-typecheck-baseline.test.mjs',
  },
  'scripts/portal-vacuous-test-ratchet.sh': {
    strategy: 'delegate',
    delegate: 'scripts/shrink-only-ratchet-cli.mjs',
    modes: ['--update'],
  },
  'scripts/run-agent-tool-config-mutations.mjs': {
    strategy: 'native', modes: ['--baseline', '--r5-baseline', '--r6-baseline'],
    proof: 'scripts/agent-tool-config.test.mjs',
  },
  'scripts/scan-capped-result-completeness.mjs': {
    strategy: 'proposal', modes: [],
    proposalModes: ['--print-baseline'], proposalProof: PROPOSAL_PROOF,
  },
  'scripts/scan-edge-unchecked-writes.mjs': {
    strategy: 'shared', helper: 'updateShrinkOnlyRatchet', modes: ['--update'],
  },
  'scripts/scan-query-contract-drift.mjs': {
    strategy: 'shared', helper: 'updateShrinkOnlyRatchet', modes: ['--update'],
  },
  'scripts/scan-unapplied-schema-deps.mjs': {
    strategy: 'shared', helper: 'updateShrinkOnlyRatchet', modes: ['--update'],
  },
  'scripts/scan-unbounded-materialization.mjs': {
    strategy: 'shared', helper: 'updateShrinkOnlyRatchet', modes: ['--update'],
  },
  'scripts/semgrep-invariants-ratchet.sh': {
    strategy: 'native', modes: ['--update'],
    proof: 'scripts/tests/semgrep-gates-regression.sh',
  },
  'scripts/shrink-only-ratchet-cli.mjs': {
    strategy: 'shared', helper: 'updateShrinkOnlyRatchet', modes: ['scalar'],
  },
});

function productionScript(path) {
  if (!/\.(?:mjs|cjs|js|ts|py|sh|bash)$/.test(path)) return false;
  const name = basename(path);
  if (path.includes('/tests/') || /^(?:test|spec)[._-]|[._-](?:test|spec)\./.test(name)) return false;
  return true;
}

function walk(root = '.') {
  const files = [];
  const symlinks = [];
  const visit = (directory) => {
    for (const name of readdirSync(directory).sort()) {
      if (INVENTORY_IGNORES.has(name)) continue;
      const path = join(directory, name);
      const stat = lstatSync(path);
      if (stat.isSymbolicLink()) {
        symlinks.push(path);
        continue;
      }
      if (stat.isDirectory()) visit(path);
      else if (stat.isFile() && productionScript(path)) files.push(path);
    }
  };
  visit(root);
  return { files, symlinks };
}

function hasArgumentParser(source) {
  return /process\.argv|sys\.argv|\$\{?1(?::-[^}]*)?\}?/.test(source);
}

function scriptKind(path) {
  return path.endsWith('.ts') ? ts.ScriptKind.TS : ts.ScriptKind.JS;
}

function jsWriterTargets(path, source) {
  const ast = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true, scriptKind(path));
  const namespaces = new Set();
  const methods = new Map();
  const localMutators = new Set();
  const externalCallables = new Set();
  const externalNamespaces = new Set();
  const baselineValues = new Set();

  const bindModule = (name, imported) => {
    if (imported === '*' || imported === 'default' || imported === 'promises') {
      namespaces.add(name);
    } else if (FS_MUTATOR_TARGET.has(imported)) {
      methods.set(name, imported);
    }
  };

  for (const statement of ast.statements) {
    if (ts.isImportDeclaration(statement) && ts.isStringLiteral(statement.moduleSpecifier)
        && FS_MODULES.has(statement.moduleSpecifier.text)) {
      const clause = statement.importClause;
      if (clause?.name) bindModule(clause.name.text, 'default');
      const bindings = clause?.namedBindings;
      if (bindings && ts.isNamespaceImport(bindings)) bindModule(bindings.name.text, '*');
      if (bindings && ts.isNamedImports(bindings)) {
        for (const element of bindings.elements) {
          bindModule(element.name.text, element.propertyName?.text ?? element.name.text);
        }
      }
    } else if (ts.isImportDeclaration(statement)
        && ts.isStringLiteral(statement.moduleSpecifier)
        && statement.moduleSpecifier.text.startsWith('.')
        && !statement.moduleSpecifier.text.endsWith('/shrink-only-ratchet.mjs')) {
      const clause = statement.importClause;
      if (clause?.name) externalCallables.add(clause.name.text);
      const bindings = clause?.namedBindings;
      if (bindings && ts.isNamespaceImport(bindings)) {
        externalNamespaces.add(bindings.name.text);
      }
      if (bindings && ts.isNamedImports(bindings)) {
        for (const element of bindings.elements) externalCallables.add(element.name.text);
      }
    }
  }

  const stringProperty = (node) => {
    if (ts.isPropertyAccessExpression(node)) return node.name.text;
    if (ts.isElementAccessExpression(node)
        && (ts.isStringLiteral(node.argumentExpression)
          || ts.isNoSubstitutionTemplateLiteral(node.argumentExpression))) {
      return node.argumentExpression.text;
    }
    return null;
  };
  const methodFor = (node) => {
    if (ts.isIdentifier(node)) {
      return methods.get(node.text)
        ?? (FS_MUTATOR_TARGET.has(node.text) ? node.text : null);
    }
    if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) {
      const property = stringProperty(node);
      if (!property || !FS_MUTATOR_TARGET.has(property)) return null;
      const base = node.expression;
      const namespaceExpression = (candidate) => {
        if (ts.isIdentifier(candidate)) return namespaces.has(candidate.text);
        if (ts.isCallExpression(candidate) && ts.isIdentifier(candidate.expression)
            && candidate.expression.text === 'require' && candidate.arguments.length === 1
            && ts.isStringLiteral(candidate.arguments[0])) {
          return FS_MODULES.has(candidate.arguments[0].text);
        }
        if ((ts.isPropertyAccessExpression(candidate) || ts.isElementAccessExpression(candidate))
            && stringProperty(candidate) === 'promises') {
          return namespaceExpression(candidate.expression);
        }
        return false;
      };
      if (namespaceExpression(base)) {
        return property;
      }
    }
    return null;
  };

  const expressionUsesBaseline = (node) => {
    if (!node) return false;
    if (BASELINE_NAME.test(node.getText(ast))) return true;
    let found = false;
    const visitIdentifier = (child) => {
      if (ts.isIdentifier(child) && baselineValues.has(child.text)) found = true;
      if (!found) ts.forEachChild(child, visitIdentifier);
    };
    visitIdentifier(node);
    return found;
  };

  // Resolve direct require() bindings, transitive aliases of an imported
  // mutator, and aliases of a reviewed-baseline path. Repeating reaches both
  // `const b = a; const c = b` and `const target = BASELINE; persist(target)`
  // without trusting identifier spelling at the eventual write site.
  for (let pass = 0; pass < 8; pass += 1) {
    let changed = false;
    const visitAliases = (node) => {
      if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
        const initializer = node.initializer;
        if (expressionUsesBaseline(initializer) && !baselineValues.has(node.name.text)) {
          baselineValues.add(node.name.text); changed = true;
        }
        if (ts.isCallExpression(initializer) && ts.isIdentifier(initializer.expression)
            && initializer.expression.text === 'require' && initializer.arguments.length === 1
            && ts.isStringLiteral(initializer.arguments[0])
            && FS_MODULES.has(initializer.arguments[0].text) && !namespaces.has(node.name.text)) {
          namespaces.add(node.name.text); changed = true;
        }
        if ((ts.isPropertyAccessExpression(initializer) || ts.isElementAccessExpression(initializer))
            && stringProperty(initializer) === 'promises'
            && ts.isIdentifier(initializer.expression)
            && namespaces.has(initializer.expression.text)
            && !namespaces.has(node.name.text)) {
          namespaces.add(node.name.text); changed = true;
        }
        const method = methodFor(initializer);
        if (method && methods.get(node.name.text) !== method) {
          methods.set(node.name.text, method); changed = true;
        }
      }
      if (ts.isVariableDeclaration(node) && ts.isObjectBindingPattern(node.name)
          && node.initializer && ts.isCallExpression(node.initializer)
          && ts.isIdentifier(node.initializer.expression)
          && node.initializer.expression.text === 'require'
          && ts.isStringLiteral(node.initializer.arguments[0] ?? ast)
          && FS_MODULES.has(node.initializer.arguments[0].text)) {
        for (const element of node.name.elements) {
          if (!ts.isIdentifier(element.name)) continue;
          const imported = element.propertyName?.getText(ast) ?? element.name.text;
          if (FS_MUTATOR_TARGET.has(imported) && methods.get(element.name.text) !== imported) {
            methods.set(element.name.text, imported); changed = true;
          }
        }
      }
      ts.forEachChild(node, visitAliases);
    };
    visitAliases(ast);
    if (!changed) break;
  }

  const targets = [];
  const mutatingFunctions = new Map();
  const functionStack = [];
  const visit = (node) => {
    let functionName = null;
    if (ts.isFunctionDeclaration(node) && node.name) functionName = node.name.text;
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name)
        && node.initializer && (ts.isArrowFunction(node.initializer)
          || ts.isFunctionExpression(node.initializer))) functionName = node.name.text;
    if (functionName) functionStack.push(functionName);
    if (ts.isCallExpression(node)) {
      const method = methodFor(node.expression);
      if (method) {
        const index = FS_MUTATOR_TARGET.get(method);
        const argument = node.arguments[index];
        const target = argument?.getText(ast) ?? '<unknown>';
        targets.push(expressionUsesBaseline(argument) ? `${target} <reviewed-baseline>` : target);
        if (functionStack.length) localMutators.add(functionStack.at(-1));
      }
      if (ts.isIdentifier(node.expression) && localMutators.has(node.expression.text)) {
        const argument = node.arguments[0];
        if (expressionUsesBaseline(argument)) {
          targets.push(`${argument.getText(ast)} <reviewed-baseline>`);
        }
      }
      const externalCall = ts.isIdentifier(node.expression)
        ? externalCallables.has(node.expression.text)
        : (ts.isPropertyAccessExpression(node.expression)
          || ts.isElementAccessExpression(node.expression))
          && ts.isIdentifier(node.expression.expression)
          && externalNamespaces.has(node.expression.expression.text);
      if (externalCall) {
        const argument = node.arguments[0];
        if (expressionUsesBaseline(argument)) {
          targets.push(`${argument.getText(ast)} <reviewed-baseline>`);
        }
      }
    }
    ts.forEachChild(node, visit);
    if (functionName) functionStack.pop();
  };
  visit(ast);
  return targets;
}

// The analyzer has blocked at 0% CPU under load and, with no bound,
// hung the whole local battery for hours (2026-11-21). One retry absorbs a
// transient stall; a second timeout fails closed with the analyzer-failed marker.
const PYTHON_ANALYZER_TIMEOUT_MS = 120000;

// The payload goes through a private temp file, not stdin: a stdin pipe the
// parent never closed left the analyzer blocked in read(2) forever.
function runPythonAnalyzer(path, source) {
  const dir = mkdtempSync(join(tmpdir(), 'bp-ratchet-analyzer-'));
  const payload = join(dir, 'payload.json');
  try {
    writeFileSync(payload, JSON.stringify({ [path]: source }), { mode: 0o600 });
    return spawnSync('python3', [PYTHON_ANALYZER, payload], {
      cwd: process.cwd(),
      encoding: 'utf8',
      env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' },
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: 8 * 1024 * 1024,
      timeout: PYTHON_ANALYZER_TIMEOUT_MS,
      killSignal: 'SIGKILL',
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// After one file times out twice the analyzer is treated as down: every later
// file fails closed at once instead of costing two more timeouts each.
let pythonAnalyzerDown = false;

function pythonWriterTargets(path, source) {
  if (pythonAnalyzerDown) return ['<python-analyzer-failed>'];
  let result = runPythonAnalyzer(path, source);
  if (result.error?.code === 'ETIMEDOUT') result = runPythonAnalyzer(path, source);
  if (result.error?.code === 'ETIMEDOUT') pythonAnalyzerDown = true;
  if (result.error || result.status !== 0) return ['<python-analyzer-failed>'];
  try {
    const analysis = JSON.parse(result.stdout)[path];
    if (analysis?.parse_error) return ['<python-parse-error>'];
    return analysis?.write_targets ?? [];
  } catch {
    return ['<python-analyzer-invalid-output>'];
  }
}

function shellWriterTargets(source) {
  const executable = source
    .split(/\r?\n/)
    .filter((line) => !line.trimStart().startsWith('#'))
    .join('\n');
  const targets = [];
  const baselineVariables = new Set();
  for (let pass = 0; pass < 8; pass += 1) {
    let changed = false;
    for (const match of executable.matchAll(/^\s*(?:export\s+|readonly\s+|local\s+)?([A-Za-z_][A-Za-z0-9_]*)=(.*)$/gm)) {
      const [, name, value] = match;
      const aliasesBaseline = [...value.matchAll(/\$\{?([A-Za-z_][A-Za-z0-9_]*)\}?/g)]
        .some((item) => baselineVariables.has(item[1]));
      if ((BASELINE_NAME.test(value) || aliasesBaseline) && !baselineVariables.has(name)) {
        baselineVariables.add(name);
        changed = true;
      }
    }
    if (!changed) break;
  }
  const recordTarget = (target) => {
    const variable = /^['"]?\$\{?([A-Za-z_][A-Za-z0-9_]*)\}?['"]?$/.exec(target)?.[1];
    targets.push(variable && baselineVariables.has(variable)
      ? `${target} <reviewed-baseline>`
      : target);
  };
  for (const match of executable.matchAll(/(?:^|[;&|]\s*)[^\n]*?\d*>>?\s*([^\s;&|]+)/gm)) {
    recordTarget(match[1]);
  }
  for (const match of executable.matchAll(/\btee(?:\s+-[A-Za-z]+)*\s+([^\s;&|]+)/g)) {
    recordTarget(match[1]);
  }
  for (const match of executable.matchAll(/\b(?:cp|mv|install)\b[^\n;&|]*?\s+([^\s;&|]+)(?=\s*(?:[;&|]|$))/g)) {
    recordTarget(match[1]);
  }
  return targets;
}

export function writerTargetsForTest(path, source) {
  let targets = [];
  if (/\.(?:mjs|cjs|js|ts)$/.test(path)) targets = jsWriterTargets(path, source);
  else if (path.endsWith('.py')) targets = pythonWriterTargets(path, source);
  else if (/\.(?:sh|bash)$/.test(path)) targets = shellWriterTargets(source);
  return targets;
}

function hasDirectBaselineWriter(path, source) {
  const targets = writerTargetsForTest(path, source);
  return targets.some((target) =>
    BASELINE_NAME.test(target) || target.startsWith('<python-'),
  );
}

function hasBaselineWriter(path, source) {
  return (
    /updateShrinkOnlyRatchet(?:Bundle)?\s*\(/.test(source) ||
    hasDirectBaselineWriter(path, source)
  );
}

function relativeModuleImports(path, source) {
  if (!/\.(?:mjs|cjs|js|ts)$/.test(path)) return [];
  const ast = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true, scriptKind(path));
  const specifiers = [];
  const visit = (node) => {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node))
        && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)
        && node.moduleSpecifier.text.startsWith('.')) {
      specifiers.push(node.moduleSpecifier.text);
    }
    if (ts.isCallExpression(node) && node.arguments.length === 1
        && ts.isStringLiteral(node.arguments[0])
        && node.arguments[0].text.startsWith('.')
        && ((ts.isIdentifier(node.expression) && node.expression.text === 'require')
          || node.expression.kind === ts.SyntaxKind.ImportKeyword)) {
      specifiers.push(node.arguments[0].text);
    }
    ts.forEachChild(node, visit);
  };
  visit(ast);
  return specifiers;
}

function resolveSourceImport(importer, specifier, sources) {
  const base = relative(process.cwd(), resolve(dirname(importer), specifier)).replaceAll('\\', '/');
  for (const candidate of [
    base,
    ...['mjs', 'cjs', 'js', 'ts'].map((extension) => `${base}.${extension}`),
    ...['mjs', 'cjs', 'js', 'ts'].map((extension) => `${base}/index.${extension}`),
  ]) {
    if (sources.has(candidate)) return candidate;
  }
  return null;
}

// A JS/TS file becomes an import-graph root only when `baseline` appears in its
// code. A comment such as `prisma/migrations/0_baseline` made an application
// runner a root, so its whole application import graph was scanned for writers.
function mentionsBaseline(path, source) {
  if (!/\.(?:mjs|cjs|js|ts)$/.test(path)) return /baseline/i.test(source);
  const scanner = ts.createScanner(ts.ScriptTarget.Latest, true, ts.LanguageVariant.Standard, source);
  for (let token = scanner.scan(); token !== ts.SyntaxKind.EndOfFileToken; token = scanner.scan()) {
    if (/baseline/i.test(scanner.getTokenText())) return true;
  }
  return false;
}

function discoveredPaths(sources, registeredPaths = []) {
  const discovered = new Set();
  const importRoots = new Set(registeredPaths);
  for (const [path, source] of sources) {
    if (path === SELF_PATH) continue;
    if (FLAG_MODES.some((mode) => source.includes(mode))) {
      discovered.add(path);
      importRoots.add(path);
    }
    if (hasArgumentParser(source) && mentionsBaseline(path, source)) importRoots.add(path);
    if (hasArgumentParser(source) && /baseline/i.test(source) && hasBaselineWriter(path, source)) {
      discovered.add(path);
    }
  }
  const reachable = [...importRoots];
  for (let index = 0; index < reachable.length; index += 1) {
    const importer = reachable[index];
    const source = sources.get(importer);
    if (source === undefined) continue;
    for (const specifier of relativeModuleImports(importer, source)) {
      const imported = resolveSourceImport(importer, specifier, sources);
      if (imported && !importRoots.has(imported)) {
        importRoots.add(imported);
        reachable.push(imported);
      }
    }
  }
  for (const path of importRoots) {
    if (GUARDED_WRITER_IMPLEMENTATIONS.has(path)) continue;
    const source = sources.get(path);
    if (source !== undefined && hasDirectBaselineWriter(path, source)) discovered.add(path);
  }
  return [...discovered].sort();
}

function importedSharedCall(path, source, helper) {
  if (!/\.(?:mjs|cjs|js|ts)$/.test(path)) return false;
  const virtualPath = resolve(path);
  const ast = ts.createSourceFile(
    virtualPath,
    source,
    ts.ScriptTarget.Latest,
    true,
    scriptKind(path),
  );
  const options = {
    allowJs: true,
    noLib: true,
    noResolve: true,
    target: ts.ScriptTarget.Latest,
  };
  const baseHost = ts.createCompilerHost(options);
  const host = {
    ...baseHost,
    fileExists: (file) => file === virtualPath || baseHost.fileExists(file),
    readFile: (file) => file === virtualPath ? source : baseHost.readFile(file),
    getSourceFile: (file, languageVersion) =>
      file === virtualPath ? ast : baseHost.getSourceFile(file, languageVersion),
  };
  const checker = ts.createProgram([virtualPath], options, host).getTypeChecker();
  const importedSymbols = new Set();
  for (const statement of ast.statements) {
    if (!ts.isImportDeclaration(statement)) continue;
    if (!ts.isStringLiteral(statement.moduleSpecifier)) continue;
    if (!statement.moduleSpecifier.text.endsWith('/shrink-only-ratchet.mjs')) continue;
    const bindings = statement.importClause?.namedBindings;
    if (!bindings || !ts.isNamedImports(bindings)) continue;
    for (const element of bindings.elements) {
      if ((element.propertyName?.text ?? element.name.text) === helper) {
        const symbol = checker.getSymbolAtLocation(element.name);
        if (symbol) importedSymbols.add(symbol);
      }
    }
  }
  let called = false;
  const visit = (node) => {
    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      importedSymbols.has(checker.getSymbolAtLocation(node.expression))
    ) {
      called = true;
    }
    ts.forEachChild(node, visit);
  };
  visit(ast);
  return called;
}

function executableDelegate(source, delegate) {
  const basename = delegate.split('/').at(-1);
  return source.split(/\r?\n/).some((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return false;
    return /(?:^|[|&;()]|\b)node\s/.test(trimmed) && trimmed.includes(basename);
  });
}

function runnerWiresProof(proof, runnerText) {
  const logical = runnerText.replace(/\\\r?\n\s*/g, ' ');
  return logical.split(/\r?\n/).some((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#') || !trimmed.includes(proof)) return false;
    return /\b(?:run_proof|node_test_floor|node\s+--test|sh|bash|python3)\b/.test(trimmed);
  });
}

function proofProblems(path, proof, sources, runnerText, label) {
  const problems = [];
  if (!proof || (!sources.has(proof) && !existsSync(proof))) {
    problems.push(`${path} names a missing ${label}: ${String(proof)}`);
  } else if (!runnerWiresProof(proof, runnerText)) {
    problems.push(`${path} ${label} is not executable-runner-wired: ${proof}`);
  }
  return problems;
}

export function policyProblems({
  sources,
  registry = REGISTRY,
  proofText = '',
  symlinkPaths = [],
}) {
  const registered = Object.keys(registry).sort();
  const discovered = discoveredPaths(sources, registered);
  const problems = symlinkPaths.map(
    (path) => `symlinked path is outside the whole-repo maintenance inventory: ${path}`,
  );
  for (const path of discovered.filter((item) => !(item in registry))) {
    problems.push(`unregistered maintenance or proposal path: ${path}`);
  }
  for (const path of registered.filter((item) => !discovered.includes(item))) {
    problems.push(`stale registry entry has no maintenance/proposal behavior: ${path}`);
  }

  for (const [path, record] of Object.entries(registry)) {
    const source = sources.get(path) ?? '';
    for (const mode of [...(record.modes ?? []), ...(record.proposalModes ?? [])]) {
      if (!source.includes(mode)) problems.push(`${path} no longer exposes registered mode ${mode}`);
    }
    for (const mode of FLAG_MODES.filter((item) => source.includes(item))) {
      if (![...(record.modes ?? []), ...(record.proposalModes ?? [])].includes(mode)) {
        problems.push(`${path} exposes unclassified maintenance/proposal mode ${mode}`);
      }
    }

    if (record.strategy === 'shared') {
      if (!importedSharedCall(path, source, record.helper)) {
        problems.push(`${path} does not import and execute shared guard ${record.helper}`);
      }
      if (hasDirectBaselineWriter(path, source)) {
        problems.push(`${path} contains a direct reviewed-baseline writer outside the shared guard`);
      }
    } else if (record.strategy === 'delegate') {
      if (!record.delegate || !executableDelegate(source, record.delegate)) {
        problems.push(`${path} does not execute registered guarded delegate ${String(record.delegate)}`);
      }
      if (hasDirectBaselineWriter(path, source)) {
        problems.push(`${path} contains a direct writer instead of using its guarded delegate`);
      }
    } else if (record.strategy === 'native') {
      if (!source.includes(NATIVE_MARKER)) {
        problems.push(`${path} lacks the native shrink-only review marker`);
      }
      problems.push(...proofProblems(path, record.proof, sources, proofText, 'hostile proof'));
    } else if (record.strategy === 'proposal') {
      if (hasDirectBaselineWriter(path, source)) {
        problems.push(`${path} proposal path contains a direct writer`);
      }
    } else {
      problems.push(`${path} has unsupported strategy ${String(record.strategy)}`);
    }

    if (record.proof && record.strategy !== 'native') {
      problems.push(...proofProblems(path, record.proof, sources, proofText, 'hostile proof'));
    }
    if ((record.proposalModes ?? []).length > 0) {
      problems.push(
        ...proofProblems(path, record.proposalProof, sources, proofText, 'read-only proposal proof'),
      );
    }
  }
  return problems;
}

function selftest() {
  const shared = 'scripts/shared.mjs';
  const native = 'scripts/native.sh';
  const delegate = 'scripts/delegate.sh';
  const proposal = 'scripts/proposal.mjs';
  const proof = 'scripts/native.test.mjs';
  const proposalProof = 'scripts/proposal.test.mjs';
  const guardedSource = `
    import { updateShrinkOnlyRatchet } from './shrink-only-ratchet.mjs';
    if (process.argv.includes('--update')) updateShrinkOnlyRatchet({});
  `;
  const cleanSources = new Map([
    [shared, guardedSource],
    [native, `# ${NATIVE_MARKER}\ncase "$1" in --update) write_baseline "$BASELINE";; esac`],
    [delegate, `if [ "$1" = "--update" ]; then node scripts/shared.mjs; fi`],
    [proposal, `if (process.argv.includes('--print-baseline')) console.log(BASELINE);`],
    [proof, 'hostile proof'],
    [proposalProof, 'proposal proof'],
  ]);
  const cleanRegistry = {
    [shared]: { strategy: 'shared', helper: 'updateShrinkOnlyRatchet', modes: ['--update'] },
    [native]: { strategy: 'native', modes: ['--update'], proof },
    [delegate]: { strategy: 'delegate', modes: ['--update'], delegate: shared },
    [proposal]: {
      strategy: 'proposal', modes: [], proposalModes: ['--print-baseline'], proposalProof,
    },
  };
  const runner = `run_proof ${proof} 1\nnode_test_floor proposal ${proposalProof} 1`;
  assert.deepEqual(policyProblems({ sources: cleanSources, registry: cleanRegistry, proofText: runner }), []);

  const unregistered = new Map(cleanSources);
  unregistered.set('scripts/new.mjs', `if (process.argv.includes('--update')) writeFileSync(BASELINE, '9')`);
  assert.match(policyProblems({ sources: unregistered, registry: cleanRegistry, proofText: runner }).join('\n'), /unregistered/);

  const commentOnly = new Map(cleanSources);
  commentOnly.set(shared, `// --update updateShrinkOnlyRatchet({})\nimport { updateShrinkOnlyRatchet } from './shrink-only-ratchet.mjs';`);
  assert.match(policyProblems({ sources: commentOnly, registry: cleanRegistry, proofText: runner }).join('\n'), /does not import and execute/);

  const dynamic = new Map(cleanSources);
  dynamic.set('scripts/dynamic.mjs', `const mode=['up','date'].join(''); if(process.argv[2]===mode) writeFileSync(BASELINE,current)`);
  assert.match(policyProblems({ sources: dynamic, registry: cleanRegistry, proofText: runner }).join('\n'), /unregistered/);

  const registeredDynamic = new Map(cleanSources);
  registeredDynamic.set(shared, `${guardedSource}\nconst mode=['up','date'].join(''); if(process.argv[2]===mode) writeFileSync(BASELINE,current)`);
  assert.match(
    policyProblems({ sources: registeredDynamic, registry: cleanRegistry, proofText: runner }).join('\n'),
    /direct reviewed-baseline writer/,
  );

  const jsWriterBypasses = [
    `import { writeFileSync as wf } from 'node:fs'; wf(BASELINE, current);`,
    `import * as fs from 'node:fs'; fs['writeFileSync'](BASELINE, current);`,
    `import { writeFileSync } from 'node:fs'; const persist=writeFileSync; persist(BASELINE,current);`,
    `import { writeFile } from 'node:fs'; writeFile(BASELINE,current,()=>{});`,
    `import { promises as fs } from 'node:fs'; await fs.writeFile(BASELINE,current);`,
    `import { copyFileSync } from 'node:fs'; copyFileSync(candidate,BASELINE);`,
    `import { writeFileSync } from 'node:fs'; function persist(path,value){writeFileSync(path,value)} persist(BASELINE,current);`,
    `import { writeFileSync } from 'node:fs'; const target=BASELINE; writeFileSync(target,current);`,
    `import * as filesystem from 'node:fs'; const asyncFs=filesystem.promises; await asyncFs.writeFile(BASELINE,current);`,
  ];
  for (const bypass of jsWriterBypasses) {
    const mutated = new Map(cleanSources);
    mutated.set(shared, `${guardedSource}\n${bypass}`);
    assert.match(
      policyProblems({ sources: mutated, registry: cleanRegistry, proofText: runner }).join('\n'),
      /direct reviewed-baseline writer/,
    );
  }
  const nestedModuleWriter = new Map(cleanSources);
  nestedModuleWriter.set(
    shared,
    `${guardedSource}\nimport { persist } from './nested-writer.mjs'; persist(BASELINE,current);`,
  );
  assert.match(
    policyProblems({ sources: nestedModuleWriter, registry: cleanRegistry, proofText: runner }).join('\n'),
    /direct reviewed-baseline writer/,
  );
  const sideEffectNestedWriter = new Map(cleanSources);
  sideEffectNestedWriter.set(shared, `${guardedSource}\nimport './nested-writer.mjs';`);
  sideEffectNestedWriter.set(
    'scripts/nested-writer.mjs',
    `import { writeFileSync } from 'node:fs'; writeFileSync(BASELINE,current);`,
  );
  assert.match(
    policyProblems({ sources: sideEffectNestedWriter, registry: cleanRegistry, proofText: runner }).join('\n'),
    /unregistered maintenance or proposal path: scripts\/nested-writer\.mjs/,
  );
  const aliasedNestedModuleWriter = new Map(cleanSources);
  aliasedNestedModuleWriter.set(
    shared,
    `${guardedSource}\nimport { persist } from './nested-writer.mjs'; const target=BASELINE; persist(target,current);`,
  );
  assert.match(
    policyProblems({ sources: aliasedNestedModuleWriter, registry: cleanRegistry, proofText: runner }).join('\n'),
    /direct reviewed-baseline writer/,
  );

  const shadowedImport = new Map(cleanSources);
  shadowedImport.set(
    shared,
    `import { updateShrinkOnlyRatchet } from './shrink-only-ratchet.mjs';
     function fake(updateShrinkOnlyRatchet){ updateShrinkOnlyRatchet({}); }
     if(process.argv.includes('--update')) fake(()=>{});`,
  );
  assert.match(
    policyProblems({ sources: shadowedImport, registry: cleanRegistry, proofText: runner }).join('\n'),
    /does not import and execute/,
  );

  for (const [path, source] of Object.entries({
    'scripts/dynamic-python-path.py':
      `import sys\nfrom pathlib import Path as P\nmode='--'+'update'\nif sys.argv[1]==mode:P(BASELINE).write_text(current)`,
    'scripts/dynamic-python-open.py':
      `import sys\nmode='--'+'update'\nif sys.argv[1]==mode:open(BASELINE,'w').write(current)`,
    'scripts/dynamic-python-alias.py':
      `import sys\ntarget=BASELINE\nmode='--'+'update'\nif sys.argv[1]==mode:open(target,'w').write(current)`,
    'scripts/dynamic-python-path-replace.py':
      `import sys\nfrom pathlib import Path\nmode='--'+'update'\nif sys.argv[1]==mode:Path(candidate).replace(BASELINE)`,
    'scripts/dynamic-shell-redirect.sh':
      `mode="--""update"\n[ "$1" = "$mode" ] && printf '%s' "$current" > "$baseline"`,
    'scripts/dynamic-shell-tee.sh':
      `mode="--""update"\n[ "$1" = "$mode" ] && printf '%s' "$current" | tee "$BASELINE"`,
    'scripts/dynamic-shell-alias.sh':
      `target="$BASELINE"\nmode="--""update"\n[ "$1" = "$mode" ] && printf '%s' "$current" > "$target"`,
  })) {
    const mutated = new Map(cleanSources);
    mutated.set(path, source);
    assert.match(
      policyProblems({ sources: mutated, registry: cleanRegistry, proofText: runner }).join('\n'),
      /unregistered/,
    );
  }

  assert.match(
    policyProblems({
      sources: cleanSources,
      registry: cleanRegistry,
      proofText: runner,
      symlinkPaths: ['scripts/symlinked-ratchet.sh'],
    }).join('\n'),
    /symlinked path/,
  );

  const packageLocal = new Map(cleanSources);
  packageLocal.set('packages/local-ratchet/update.ts', `if(process.argv[2] === 'update') writeFileSync(BASELINE,current)`);
  assert.match(
    policyProblems({ sources: packageLocal, registry: cleanRegistry, proofText: runner }).join('\n'),
    /unregistered/,
  );

  const inventoryRoot = mkdtempSync(join(tmpdir(), 'ratchet-policy-inventory-'));
  try {
    const packageDirectory = join(inventoryRoot, 'packages', 'local-ratchet');
    mkdirSync(packageDirectory, { recursive: true });
    writeFileSync(join(packageDirectory, 'update.ts'), 'production updater');
    assert.equal(
      walk(inventoryRoot).files.some((path) => path.endsWith('packages/local-ratchet/update.ts')),
      true,
    );
  } finally {
    rmSync(inventoryRoot, { recursive: true, force: true });
  }

  // A script whose only `baseline` is a comment is not an import root, so an
  // application helper it reaches is not scanned; a real writer still is.
  const commentRunner = 'backend/src/runner.cjs';
  const reachedHelper = 'backend/src/helper.ts';
  const reachedSources = new Map(cleanSources);
  reachedSources.set(commentRunner, `// prisma/migrations/0_baseline\nconst a = process.argv[2]; require('./helper');`);
  reachedSources.set(
    reachedHelper,
    `import { persist } from './other'; const allowance = 1; const policy = allowance; persist(policy);`,
  );
  assert.deepEqual(policyProblems({ sources: reachedSources, registry: cleanRegistry, proofText: runner }), []);
  const codeRunner = new Map(reachedSources);
  codeRunner.set(commentRunner, `const baseline = process.argv[2]; require('./helper');`);
  assert.match(
    policyProblems({ sources: codeRunner, registry: cleanRegistry, proofText: runner }).join('\n'),
    /unregistered maintenance or proposal path: backend\/src\/helper\.ts/,
  );
  const realWriter = new Map(codeRunner);
  realWriter.set(
    reachedHelper,
    `import { writeFileSync } from 'node:fs'; writeFileSync(BASELINE, current);`,
  );
  assert.match(
    policyProblems({ sources: realWriter, registry: cleanRegistry, proofText: runner }).join('\n'),
    /unregistered maintenance or proposal path: backend\/src\/helper\.ts/,
  );

  const alternate = new Map(cleanSources);
  alternate.set('scripts/alternate.mjs', `if(process.argv.includes('--snapshot-head')) console.log(BASELINE)`);
  assert.match(policyProblems({ sources: alternate, registry: cleanRegistry, proofText: runner }).join('\n'), /unregistered/);

  assert.match(
    policyProblems({ sources: cleanSources, registry: cleanRegistry, proofText: `# run_proof ${proof}` }).join('\n'),
    /not executable-runner-wired/,
  );
  console.log('PASS: ratchet-maintenance registry selftest (30 hostile mutation shapes, comment-only baseline root)');
}

function main() {
  if (process.argv.includes('--selftest')) return selftest();
  if (Object.keys(REGISTRY).length < MIN_REGISTERED_RATCHETS) {
    console.error(`FAIL: ratchet registry shrank below ${MIN_REGISTERED_RATCHETS} entries`);
    process.exit(2);
  }
  const { files, symlinks } = walk();
  const sources = new Map(files.map((path) => [path, readFileSync(path, 'utf8')]));
  const proofText = [
    'scripts/ci-local-gates.sh',
    '.github/workflows/gate-integrity.yml',
    '.github/workflows/workflow-guard-tests.yml',
  ].filter(existsSync).map((path) => readFileSync(path, 'utf8')).join('\n');
  const problems = policyProblems({ sources, proofText, symlinkPaths: symlinks });
  if (problems.length) {
    console.error('FAIL: ratchet-maintenance policy:');
    problems.forEach((problem) => console.error(`  ${problem}`));
    process.exit(1);
  }
  console.log(`PASS: ${Object.keys(REGISTRY).length} maintenance/proposal paths are registered and shrink-only`);
}

if (
  process.argv[1] &&
  relative(process.cwd(), process.argv[1]).replaceAll('\\', '/') === SELF_PATH
) {
  main();
}
