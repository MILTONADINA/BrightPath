#!/usr/bin/env node
/**
 * Spec-driven development, enforced.
 *
 * `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` is the loop's source of
 * truth: every rule it enforces is a numbered, normative clause, and every
 * clause declares what enforces it. This gate makes that a fact rather than an
 * intention, in BOTH directions:
 *
 *   spec -> code   every clause's `Enforced by:` reference resolves to a gate
 *                  that exists in scripts/ci-local-gates.sh, a runner-wired
 *                  check/test, a separately tracked PROCESS control, or the
 *                  literal UNENFORCED.
 *   code -> spec   every gate in scripts/ci-local-gates.sh and every
 *                  workflow-only enforcement script is cited by at least one
 *                  clause. A gate with no clause cannot be reviewed: nothing
 *                  says which guarantee it exists to protect, so a weakened
 *                  gate is indistinguishable from a narrowed one.
 *
 * And it ratchets the honesty of the spec itself. `UNENFORCED` is an allowed,
 * visible admission of debt — but the ratchet records the enforcement STATE OF
 * EACH CLAUSE, not a count. A count conflates two opposite things: downgrading
 * an enforced clause (a regression, and the cheap way to satisfy this gate) and
 * adding a new clause for a shape that genuinely is not mechanically checkable
 * yet. The latter must ship with a wired PROCESS control rather than replenishing
 * frozen enforcement debt. So:
 *   - a clause that WAS enforced may never become UNENFORCED;
 *   - a clause that existed may never disappear (retire it with SUPERSEDED BY);
 *   - a NEW clause must be mechanically enforced or PROCESS-controlled.
 *
 * Usage:
 *   node scripts/check-spec-traceability.mjs
 *   node scripts/check-spec-traceability.mjs --update
 *   node scripts/check-spec-traceability.mjs --selftest
 */
import {
  existsSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import {
  dirname,
  isAbsolute,
  join,
  normalize,
  relative,
  resolve,
} from 'node:path';
import ts from 'typescript';
import { updateShrinkOnlyRatchetBundle } from './shrink-only-ratchet.mjs';
import {
  clauseFieldValues,
  clauseStructureProblems,
  parseClauses,
} from './spec-clause-grammar.mjs';
export {
  clauseFieldValues,
  clauseStructureProblems,
  parseClauses,
} from './spec-clause-grammar.mjs';

const SPEC_FILE = 'docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md';
const GATES_FILE = 'scripts/ci-local-gates.sh';
const BASELINE_FILE = 'scripts/.spec-unenforced-baseline';
const FALSIFIABILITY_BASELINE_FILE = 'scripts/.spec-falsifiability-baseline';

function validClauseStateBaseline(value, keys) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  if (typeof value._provenance !== 'string' || value._provenance.length === 0) return false;
  const expectedKeys = ['_provenance', ...keys].sort();
  const actualKeys = Object.keys(value).sort();
  if (
    actualKeys.length !== expectedKeys.length ||
    actualKeys.some((key, index) => key !== expectedKeys[index])
  ) {
    return false;
  }
  const all = [];
  for (const key of keys) {
    const entries = value[key];
    if (!Array.isArray(entries)) return false;
    if (
      entries.some((entry) => typeof entry !== 'string' || !/^INV-[A-Z]+-\d{3}$/.test(entry)) ||
      entries.some((entry, index) => index > 0 && entries[index - 1] >= entry)
    ) {
      return false;
    }
    all.push(...entries);
  }
  return new Set(all).size === all.length;
}

/**
 * A walk that finds nothing is not a pass (INV-VERIFY-002). These floors sit
 * just under the measured values so a parser regression reports FAIL rather
 * than silently certifying an empty corpus.
 */
const MIN_CLAUSES = 45;
const MIN_GATES = 40;
const MIN_WORKFLOW_FILES = 20;
const MIN_WORKFLOW_RUN_BLOCKS = 100;
const MIN_WORKFLOW_SCRIPT_REFS = 25;
const MIN_HUSKY_HOOKS = 1;
const MIN_HOOK_COMMANDS = 6;
const MIN_PROCESS_AGENTS = 10;
const MIN_PROCESS_SKILLS = 10;
const MIN_PROCESS_CONTROLS = 1;

const SUPERSEDED = /^\*\*SUPERSEDED BY\s+(INV-[A-Z]+-\d{3})\*\*/;
/**
 * "A clause is **falsifiable**: it names the observation that would prove a
 * violation" is a rule of the spec's own construction (its "Rules of the spec
 * itself" section) — and until now nothing read it. A clause with no stated
 * falsification cannot be swept for: there is no observation to look for, so
 * "no violations found" means only that nobody knew what to look at.
 */
const FALSIFIED = /^\*\*Falsified by:\*\*/m;
const WHY = /^\*\*Why:\*\*/m;

/** Whether a clause body states the observation that would prove a violation. */
export function statesFalsification(body) {
  return FALSIFIED.test(body);
}

/** A clause explains the concrete risk or evidence that justifies its cost. */
export function statesRationale(body) {
  return WHY.test(body);
}


/**
 * The falsifiability ratchet, as a pure comparison so it can be exercised.
 *
 * State, not a count — the same reasoning as the enforcement ratchet above. A
 * count conflates "a clause stopped naming its falsification" (a regression)
 * with "a clause was added" (normal), and the cheapest way to satisfy a count
 * is to delete the honest admission.
 */
export function falsifiabilityProblems(
  baseline,
  falsifiableIds,
  unfalsifiedIds,
) {
  if (
    !baseline ||
    !Array.isArray(baseline.falsifiable) ||
    !Array.isArray(baseline.unfalsified)
  ) {
    return [
      `${FALSIFIABILITY_BASELINE_FILE} is missing or not the { falsifiable, unfalsified } shape.`,
    ];
  }
  const problems = [];
  for (const id of baseline.falsifiable) {
    if (unfalsifiedIds.has(id)) {
      problems.push(
        `${id} stated the observation that would falsify it and no longer does. A clause may gain a **Falsified by:** line, never lose one.`,
      );
    }
  }
  const known = new Set([...baseline.falsifiable, ...baseline.unfalsified]);
  for (const id of [...unfalsifiedIds].sort()) {
    if (!known.has(id)) {
      problems.push(
        `${id} is a new clause with no **Falsified by:** line — a clause must name the observation that would prove a violation, or it cannot be swept for.`,
      );
    }
  }
  return problems;
}

/** The `**Enforced by:**` value of a clause, or null when the field is absent. */
export function enforcedBy(body) {
  // Deliberately NOT multiline-anchored: with /m, `$` matches an end of LINE,
  // so the lazy group stopped at the first newline and a two-line reference
  // lost its second gate. Run to the next bold field or the end of the body.
  const m = body.match(
    /\*\*Enforced by:\*\*\s*([\s\S]*?)(?=\n\*\*[A-Z]|\n\n|$)/,
  );
  return m ? m[1].trim() : null;
}

/**
 * Gate ids referenced anywhere in a string: `[39]`, `[7b]`, `[34b]`.
 * Deliberately loose about the surrounding prose — the reference is the token,
 * not the sentence it sits in (INV-VERIFY-011: no house-style assumptions).
 */
export function gateRefs(text) {
  return [...text.matchAll(/\[(\d+[a-z]?)\]/g)].map((m) => m[1]);
}

/** Repo-relative mechanical paths. Markdown is never a mechanical check. */
export function pathRefs(text) {
  return [
    ...text.matchAll(
      /`([A-Za-z0-9_@./-]+\.(?:mjs|cjs|js|sh|py|ts|tsx|dart|yml|yaml))`/g,
    ),
  ]
    .map((m) => m[1])
    .filter((p) => p.includes('/'));
}

/** Markdown references are tracked only as declared human/agent PROCESS controls. */
export function processPathRefs(text) {
  return [...text.matchAll(/`([A-Za-z0-9_@./-]+\.md)`/g)]
    .map((m) => m[1])
    .filter((p) => p.includes('/'));
}

/** A clause is not fully enforced when it says so, whatever else it mentions. */
export function isUnenforced(text) {
  return /\bUNENFORCED\b|\bPARTIALLY\s+ENFORCED\b/.test(text);
}

/** New clauses may not replenish debt retired from the frozen baseline. */
export function newUnenforcedClauseProblems(
  baseline,
  unenforcedIds,
  allClauseIds,
) {
  if (
    !baseline ||
    !Array.isArray(baseline.enforced) ||
    !Array.isArray(baseline.process) ||
    !Array.isArray(baseline.unenforced)
  ) {
    return [`${BASELINE_FILE} is missing or malformed.`];
  }
  const known = new Set([
    ...baseline.enforced,
    ...baseline.process,
    ...baseline.unenforced,
  ]);
  return [...unenforcedIds]
    .filter((id) => allClauseIds.has(id) && !known.has(id))
    .sort()
    .map(
      (id) =>
        `${id} is a new UNENFORCED clause. The frozen debt set may shrink, never accept a new member; implement a gate or wired PROCESS control in the same change.`,
    );
}

/**
 * Gate ids DECLARED by the gate script.
 *
 * A gate declares itself by heading its own `echo` with its id. The `hr;`
 * prefix and the absence of leading spaces inside the quote are house
 * FORMATTING, not meaning (INV-VERIFY-011) — and requiring them hid three real,
 * independently-failing merge gates: `[14a]` and `[14b]` (the two halves of the
 * ignored-source audit) and `[15b]` (portal `lint:ci`) are each declared as a
 * plain indented `echo "     [15b] …"` and each owns its own `fail=1` branch.
 * The traceability loop below iterates this list, so a gate it cannot see is a
 * gate that may exist with no normative clause behind it — precisely what this
 * check was built to make impossible.
 *
 * A bracketed id that is not the FIRST token of the echoed text is a
 * cross-reference in prose (`echo "     Gate [11] ratchets try/catch…"`), never
 * a declaration; that distinction is semantic, so it is the one enforced here.
 */
export function parseGateIds(sh) {
  return [
    ...sh.matchAll(/^[ \t]*(?:hr;[ \t]*)?echo[ \t]+"[ \t]*\[(\d+[a-z]?)\]/gm),
  ].map((m) => m[1]);
}

/**
 * INV-VERIFY-061: every gate banner label is unique, so a clause's
 * "gate `[N]`" citation names exactly one gate.
 */
export function duplicateGateProblems(gateIds) {
  const counts = new Map();
  for (const id of gateIds) counts.set(id, (counts.get(id) || 0) + 1);
  return [...counts]
    .filter(([, n]) => n > 1)
    .map(
      ([id, n]) =>
        `gate label [${id}] is declared by ${n} banners in ${GATES_FILE} — INV-VERIFY-061 requires every gate banner label to be unique so a clause citing gate [${id}] names exactly one gate; renumber the newer gate to the next free label.`,
    );
}

/**
 * Whether a clause cites this exact gate id. Lettered gates own independently
 * failing branches and therefore require their own normative citations; a
 * parent token must never make a future child gate automatically "covered".
 */
export function gateIsCited(gateId, citedGates) {
  return citedGates.has(gateId);
}

function walkFiles(dir, predicate = () => true, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist') continue;
      walkFiles(path, predicate, out);
    } else if (entry.isFile() && predicate(path)) {
      out.push(normalize(path));
    }
  }
  return out;
}

function isRegularFile(path) {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

function normalizedRepoPath(path) {
  if (!path || isAbsolute(path)) return null;
  const absolute = resolve(path);
  const repoRelative = normalize(relative(resolve('.'), absolute));
  if (
    repoRelative === '..' ||
    repoRelative.startsWith(`..${process.platform === 'win32' ? '\\' : '/'}`)
  )
    return null;
  return repoRelative;
}

export function workflowRunBlocks(yaml) {
  const lines = yaml.split('\n');
  const blocks = [];
  for (let i = 0; i < lines.length; i += 1) {
    const match = lines[i].match(/^(\s*)(?:-\s*)?run:\s*(.*)$/);
    if (!match) continue;
    const indent = match[1].length;
    const parts = [];
    if (match[2] && !/^[>|][-+]?\s*$/.test(match[2])) parts.push(match[2]);
    for (i += 1; i < lines.length; i += 1) {
      const line = lines[i];
      if (line.trim() && line.match(/^\s*/)[0].length <= indent) {
        i -= 1;
        break;
      }
      parts.push(line.slice(Math.min(line.length, indent + 2)));
    }
    blocks.push(parts.join('\n').trim());
  }
  return blocks;
}

function shellCommandText(shell) {
  return shell
    .split('\n')
    .filter((line) => {
      const trimmed = line.trim();
      return (
        trimmed.length > 0 &&
        !trimmed.startsWith('#') &&
        !/^(?:echo|printf)\b/.test(trimmed)
      );
    })
    .join('\n');
}

const FILE_TOKEN =
  /(^|[^A-Za-z0-9_@./-])([A-Za-z0-9_@./-]+\.(?:mjs|cjs|js|sh|py|ts|tsx|dart|yml|yaml))(?=$|[^A-Za-z0-9_@./-])/g;

function fileTokens(text) {
  return [...text.matchAll(FILE_TOKEN)].map((match) => match[2]);
}

function resolveFileToken(token, fromFile = null) {
  const stripped = token.replace(/^\.\//, '');
  const candidate =
    fromFile && (token.startsWith('./') || token.startsWith('../'))
      ? normalize(join(dirname(fromFile), token))
      : normalize(stripped);
  const repoPath = normalizedRepoPath(candidate);
  return repoPath && isRegularFile(repoPath) ? repoPath : null;
}

/** Executable repo scripts named directly by runner command text. */
function directScriptRefs(commands) {
  const refs = new Set();
  for (const command of commands) {
    for (const token of fileTokens(command)) {
      const resolved = resolveFileToken(token);
      if (resolved && /^scripts[\\/].+\.(?:mjs|cjs|js|sh|py)$/.test(resolved)) {
        refs.add(resolved);
      }
    }
  }
  return refs;
}

/** Workflow-only checks are gates too: every one needs a normative clause. */
export function uncitedWorkflowGateProblems(workflowOnlyScripts, citedPaths) {
  return [...workflowOnlyScripts]
    .filter((path) => !citedPaths.has(path))
    .sort()
    .map(
      (path) =>
        `${path} is executed directly by a workflow but cited by no clause — add it to the **Enforced by:** field of the guarantee it protects.`,
    );
}

function astFor(path, source) {
  return ts.createSourceFile(
    path,
    source,
    ts.ScriptTarget.Latest,
    true,
    path.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
}

function sourceExecutionRefs(path, source) {
  if (!/\.(?:mjs|cjs|js|ts|tsx)$/.test(path)) return [];
  const ast = astFor(path, source);
  const variables = new Map();
  const refs = new Set();

  function resolvedLiteral(value) {
    if (!value) return null;
    if (ts.isStringLiteralLike(value))
      return resolveFileToken(value.text, path);
    if (ts.isIdentifier(value)) return variables.get(value.text) ?? null;
    if (
      ts.isCallExpression(value) &&
      ts.isPropertyAccessExpression(value.expression) &&
      value.expression.name.text === 'join'
    ) {
      for (let i = value.arguments.length - 1; i >= 0; i -= 1) {
        const arg = value.arguments[i];
        if (ts.isStringLiteralLike(arg)) {
          const resolved = resolveFileToken(`./${arg.text}`, path);
          if (resolved) return resolved;
        }
      }
    }
    return null;
  }

  function collectVariables(node) {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer
    ) {
      const resolved = resolvedLiteral(node.initializer);
      if (resolved) variables.set(node.name.text, resolved);
    }
    ts.forEachChild(node, collectVariables);
  }
  collectVariables(ast);

  // Literal proof registries can feed a destructured path into spawnSync.
  // Follow that binding only when it is actually consumed by an execution call;
  // an unexecuted list of test names is not mechanical reachability.
  const registryBindings = new Map();
  let registryChecker;
  function lexicalSymbol(node) {
    if (!registryChecker) {
      const options = { noLib: true, noResolve: true, allowJs: true };
      const host = ts.createCompilerHost(options);
      host.getSourceFile = (fileName) =>
        fileName === path || fileName.endsWith(`/${path}`) ? ast : undefined;
      registryChecker = ts.createProgram([path], options, host).getTypeChecker();
    }
    return registryChecker.getSymbolAtLocation(node);
  }
  function collectRegistryBindings(node) {
    if (ts.isForOfStatement(node) && ts.isIdentifier(node.expression) &&
        ts.isVariableDeclarationList(node.initializer)) {
      const declaration = lexicalSymbol(node.expression)?.valueDeclaration;
      const registry = declaration && ts.isVariableDeclaration(declaration)
        ? declaration.initializer : undefined;
      const binding = node.initializer.declarations[0]?.name;
      if (registry && ts.isArrayLiteralExpression(registry) &&
          binding && ts.isArrayBindingPattern(binding)) {
        binding.elements.forEach((element, index) => {
          if (!ts.isBindingElement(element) || !ts.isIdentifier(element.name)) return;
          const references = registry.elements.flatMap((row) => {
            if (!ts.isArrayLiteralExpression(row)) return [];
            const resolved = resolvedLiteral(row.elements[index]);
            return resolved ? [resolved] : [];
          });
          registryBindings.set(lexicalSymbol(element.name), references);
        });
      }
    }
    ts.forEachChild(node, collectRegistryBindings);
  }
  collectRegistryBindings(ast);

  function collectArgumentRefs(node) {
    if (ts.isIdentifier(node)) {
      for (const ref of registryBindings.get(lexicalSymbol(node)) ?? []) refs.add(ref);
    }
    const resolved = resolvedLiteral(node);
    if (resolved) refs.add(resolved);
    ts.forEachChild(node, collectArgumentRefs);
  }

  function visit(node) {
    if (
      ts.isImportDeclaration(node) &&
      ts.isStringLiteralLike(node.moduleSpecifier)
    ) {
      const resolved = resolveFileToken(node.moduleSpecifier.text, path);
      if (resolved) refs.add(resolved);
    }
    if (ts.isCallExpression(node)) {
      const name = ts.isIdentifier(node.expression)
        ? node.expression.text
        : ts.isPropertyAccessExpression(node.expression)
          ? node.expression.name.text
          : '';
      if (['spawn', 'spawnSync', 'execFile', 'execFileSync'].includes(name)) {
        node.arguments.forEach(collectArgumentRefs);
      }
      if (node.expression.kind === ts.SyntaxKind.ImportKeyword) {
        node.arguments.forEach(collectArgumentRefs);
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);
  return [...refs];
}

function hookCommands(settings) {
  const commands = [];
  function visit(value) {
    if (Array.isArray(value)) {
      value.forEach(visit);
    } else if (value && typeof value === 'object') {
      if (typeof value.command === 'string') commands.push(value.command);
      Object.values(value).forEach(visit);
    }
  }
  visit(settings.hooks ?? {});
  return commands;
}

export function discoverMechanicalPaths() {
  const paths = new Set([GATES_FILE]);
  const workflowFiles = walkFiles('.github/workflows', (path) =>
    /\.ya?ml$/.test(path),
  );
  // INV-VERIFY-002 / R121-25: preserve each walked tree only after its own
  // floor is recorded below. Flattening collector callbacks is an aggregate
  // shape in which a healthy sibling can conceal a missing enforcement tree.
  const workflowBlocks = [];
  for (const workflowPath of workflowFiles) {
    workflowBlocks.push(
      ...workflowRunBlocks(readFileSync(workflowPath, 'utf8')),
    );
  }
  workflowFiles.forEach((path) => paths.add(path));

  const localGateCommand = shellCommandText(readFileSync(GATES_FILE, 'utf8'));
  const commands = [localGateCommand];
  commands.push(...workflowBlocks);
  const localScriptRefs = directScriptRefs([localGateCommand]);
  const workflowScriptRefs = directScriptRefs(workflowBlocks);
  const workflowOnlyScripts = new Set(
    [...workflowScriptRefs].filter(
      (path) => path !== GATES_FILE && !localScriptRefs.has(path),
    ),
  );
  const huskyHooks = walkFiles(
    '.husky',
    (path) => !path.includes(`${join('.husky', '_')}`),
  ).filter((path) => (statSync(path).mode & 0o111) !== 0);
  huskyHooks.forEach((path) => {
    paths.add(path);
    commands.push(shellCommandText(readFileSync(path, 'utf8')));
  });

  let registeredHookCommands = [];
  if (isRegularFile('.claude/settings.json')) {
    registeredHookCommands = hookCommands(
      JSON.parse(readFileSync('.claude/settings.json', 'utf8')),
    );
    commands.push(...registeredHookCommands);
  }
  const runnerText = commands.join('\n');
  for (const token of fileTokens(runnerText)) {
    const resolved = resolveFileToken(token);
    if (resolved) paths.add(resolved);
  }

  const queue = [...paths];
  for (let index = 0; index < queue.length; index += 1) {
    const path = queue[index];
    if (!isRegularFile(path)) continue;
    const source = readFileSync(path, 'utf8');
    for (const ref of sourceExecutionRefs(path, source)) {
      if (!paths.has(ref)) {
        paths.add(ref);
        queue.push(ref);
      }
    }
  }

  return {
    paths,
    runnerText,
    workflowOnlyScripts,
    metrics: {
      workflowFiles: workflowFiles.length,
      workflowRunBlocks: workflowBlocks.length,
      workflowScriptRefs: workflowScriptRefs.size,
      huskyHooks: huskyHooks.length,
      registeredHookCommands: registeredHookCommands.length,
    },
  };
}

export function discoveryFloorProblems(metrics) {
  const floors = [
    ['workflow files', metrics.workflowFiles, MIN_WORKFLOW_FILES],
    ['workflow run blocks', metrics.workflowRunBlocks, MIN_WORKFLOW_RUN_BLOCKS],
    [
      'workflow script references',
      metrics.workflowScriptRefs,
      MIN_WORKFLOW_SCRIPT_REFS,
    ],
    ['executable Husky hooks', metrics.huskyHooks, MIN_HUSKY_HOOKS],
    [
      'registered hook commands',
      metrics.registeredHookCommands,
      MIN_HOOK_COMMANDS,
    ],
    ['process agent files', metrics.processAgents, MIN_PROCESS_AGENTS],
    ['process skill files', metrics.processSkills, MIN_PROCESS_SKILLS],
    ['wired process controls', metrics.processControls, MIN_PROCESS_CONTROLS],
  ];
  return floors
    .filter(([, current, floor]) => current < floor)
    .map(
      ([label, current, floor]) =>
        `discovered only ${current} ${label} (floor ${floor}) — enforcement reachability is vacuous (INV-VERIFY-002)`,
    );
}

export function discoverProcessPaths() {
  const agents = walkFiles('.claude/agents', (path) => path.endsWith('.md'));
  const skills = walkFiles('.claude/skills', (path) =>
    path.endsWith(`${join('', 'SKILL.md')}`),
  );
  const skillText = skills.map((path) => readFileSync(path, 'utf8')).join('\n');
  const paths = new Set();
  for (const agent of agents) {
    const name = agent.split(/[\\/]/).pop().replace(/\.md$/, '');
    if (
      new RegExp(`\\b${name.replace(/[.*+?^${}()|[\\]\\]/g, '\\$&')}\\b`).test(
        skillText,
      )
    ) {
      paths.add(agent);
    }
  }
  return {
    paths,
    metrics: {
      processAgents: agents.length,
      processSkills: skills.length,
      processControls: paths.size,
    },
  };
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Resolve the backend package-script indirection before treating Jest specs as
 * collected. Seeing `npm run test:cov` is not enough: that script could be
 * replaced with `true` while every workflow continues to look wired.
 */
export function packageScriptReachesJest({
  runnerText,
  scriptName,
  scripts,
  packageRoot = 'backend',
  readLocalFile = (path) => readFileSync(path, 'utf8'),
}) {
  const invocation = new RegExp(
    `\\bnpm\\s+(?:run\\s+)?${escapeRegExp(scriptName)}(?:\\s|$)`,
    'm',
  );
  if (
    !invocation.test(runnerText) ||
    typeof scripts?.[scriptName] !== 'string'
  ) {
    return false;
  }

  const pending = [scriptName];
  const visited = new Set();
  const commandBodies = [];
  const loadedSources = [];
  while (pending.length > 0) {
    const current = pending.pop();
    if (visited.has(current) || typeof scripts[current] !== 'string') continue;
    visited.add(current);
    for (const lifecycle of [`pre${current}`, `post${current}`]) {
      if (typeof scripts[lifecycle] === 'string') pending.push(lifecycle);
    }
    const body = scripts[current];
    commandBodies.push(body);
    for (const match of body.matchAll(
      /\bnpm\s+(?:run\s+)?([A-Za-z0-9:_-]+)/g,
    )) {
      pending.push(match[1]);
    }
    for (const match of body.matchAll(
      /(?:^|&&|\|\||;|\|)\s*node\s+([A-Za-z0-9_./-]+\.(?:c|m)?js)\b/gm,
    )) {
      const localPath = normalize(join(packageRoot, match[1]));
      try {
        loadedSources.push(readLocalFile(localPath));
      } catch {
        return false;
      }
    }
  }

  const commands = commandBodies.join('\n');
  if (/(?:^|&&|\|\||;|\|)\s*(?:npx\s+)?jest(?:\s|$)/m.test(commands)) {
    return true;
  }
  return loadedSources.some(
    (source) =>
      /\bspawnSync\s*\(/.test(source) &&
      /['"]node_modules['"][\s\S]{0,120}['"]jest['"][\s\S]{0,120}['"]bin['"][\s\S]{0,120}['"]jest\.js['"]/.test(
        source,
      ),
  );
}

function collectedTest(path, runnerText) {
  if (/^backend\/src\/.+\.spec\.ts$/.test(path)) {
    const backendPackage = JSON.parse(
      readFileSync(join('backend', 'package.json'), 'utf8'),
    );
    const scriptName = path.endsWith('.integration.spec.ts')
      ? 'test:integration'
      : 'test:cov';
    return packageScriptReachesJest({
      runnerText,
      scriptName,
      scripts: backendPackage.scripts,
    });
  }
  if (
    /^apps\/portal\/src\/.+\.test\.tsx?$/.test(path) &&
    !path.startsWith('apps/portal/src/tests/e2e/')
  )
    return /\bvitest\s+run\b/.test(runnerText);
  if (/^supabase\/functions\/.+_test\.ts$/.test(path)) {
    return /(?:deno\s+test|bash\s+scripts\/test-edge-functions\.sh)[^\n]*supabase\/functions\//.test(
      runnerText,
    );
  }
  if (/^apps\/flutter\/test\/.+_test\.dart$/.test(path)) {
    return /flutter\s+test\b/.test(runnerText);
  }
  return false;
}

export function classifyEnforcement(
  enforcement,
  {
    gateIds,
    mechanicalPaths,
    processPaths,
    runnerText = '',
    fileExists = isRegularFile,
    isCollectedTest = (path) => collectedTest(path, runnerText),
  },
) {
  // INV-VERIFY-022 / R121-25: existsSync proved only that bytes existed. It let
  // any prose/source file retire an UNENFORCED clause without a runner ever
  // executing it. Mechanical paths must now be runner-reachable or collected
  // tests; named agent instructions are honest, separately ratcheted PROCESS.
  if (isUnenforced(enforcement)) {
    return { state: 'unenforced', problems: [] };
  }
  const problems = [];
  const gates = gateRefs(enforcement);
  const mechanicalRefs = pathRefs(enforcement);
  const processRefs = processPathRefs(enforcement);
  const validGates = gates.filter((gate) => gateIds.includes(gate));
  for (const gate of gates) {
    if (!gateIds.includes(gate)) {
      problems.push(
        `cites gate [${gate}], which ${GATES_FILE} does not define`,
      );
    }
  }

  let hasMechanicalPath = false;
  for (const path of mechanicalRefs) {
    const normalized = normalizedRepoPath(path);
    if (!normalized || !fileExists(normalized)) {
      problems.push(`cites ${path}, which is not a repo-relative regular file`);
      continue;
    }
    if (mechanicalPaths.has(normalized) || isCollectedTest(normalized)) {
      hasMechanicalPath = true;
      continue;
    }
    if (/\.ya?ml$/.test(normalized) && validGates.length > 0) {
      continue; // supporting configuration; the cited gate is the check
    }
    problems.push(
      `cites ${normalized}, but no gate/workflow/hook executes it and no suite collects it`,
    );
  }

  let hasProcessPath = false;
  for (const path of processRefs) {
    const normalized = normalizedRepoPath(path);
    if (!normalized || !fileExists(normalized)) {
      problems.push(`cites ${path}, which is not a repo-relative regular file`);
    } else if (!processPaths.has(normalized)) {
      problems.push(
        `cites ${normalized}, but Markdown is not a mechanical check or a wired PROCESS control`,
      );
    } else {
      hasProcessPath = true;
    }
  }

  if (validGates.length > 0 || hasMechanicalPath) {
    return { state: 'enforced', problems };
  }
  if (hasProcessPath && mechanicalRefs.length === 0) {
    return { state: 'process', problems };
  }
  if (
    gates.length === 0 &&
    mechanicalRefs.length === 0 &&
    processRefs.length === 0
  ) {
    problems.push(
      `declares enforcement but names neither a gate, executable check/test, nor PROCESS control`,
    );
  }
  return { state: null, problems };
}

// ---------------------------------------------------------------------------
// Selftest — the classifier must be proven able to say NO (INV-VERIFY-001).
// ---------------------------------------------------------------------------
const RULINGS_DIR = 'docs/architecture/rulings';

/**
 * Rulings are binding records the spec cites. A ruling file absent from the
 * index is unfindable, and a cited ruling path that does not exist is a dead
 * citation: both fail.
 */
export function rulingProblems(specText, rulingFiles, indexText) {
  const problems = [];
  const files = new Set(rulingFiles);
  for (const file of [...files].sort()) {
    if (file === 'README.md') continue;
    if (!indexText.includes(`](${file})`)) {
      problems.push(`${RULINGS_DIR}/${file} is not listed in ${RULINGS_DIR}/README.md.`);
    }
  }
  const cited = new Set(
    [...specText.matchAll(/docs\/architecture\/rulings\/([A-Za-z0-9._-]+\.md)/g)].map(
      (m) => m[1],
    ),
  );
  for (const file of [...cited].sort()) {
    if (!files.has(file)) {
      problems.push(`${SPEC_FILE} cites ${RULINGS_DIR}/${file}, which does not exist.`);
    }
  }
  return problems;
}

function rulingProblemsFromRepo(specText) {
  if (!existsSync(`${RULINGS_DIR}/README.md`)) {
    return [`${RULINGS_DIR}/README.md (the rulings index) is missing.`];
  }
  return rulingProblems(
    specText,
    readdirSync(RULINGS_DIR),
    readFileSync(`${RULINGS_DIR}/README.md`, 'utf8'),
  );
}

const SELFTEST = [
  {
    name: 'a clause heading is parsed with its id and title',
    run: () => {
      const c = parseClauses(
        '### INV-MONEY-001 — Money MUST carry a currency\nbody\n',
      );
      return (
        c.length === 1 &&
        c[0].id === 'INV-MONEY-001' &&
        c[0].body.includes('body')
      );
    },
  },
  {
    name: 'a malformed clause id is not parsed as a clause',
    run: () =>
      parseClauses('### INV-money-1 — lowercase and short\n').length === 0,
  },
  {
    name: 'a following heading ends the clause body',
    run: () => {
      const c = parseClauses('### INV-A-001 — one\nmine\n## Other\nnot mine\n');
      return c.length === 1 && !c[0].body.includes('not mine');
    },
  },
  {
    name: 'Enforced by is read, and its absence is detected',
    run: () =>
      enforcedBy('**Normative:** x\n**Enforced by:** gate `[9]`') ===
        'gate `[9]`' && enforcedBy('**Normative:** x') === null,
  },
  {
    // The bug this case exists for: with /m the lazy group stopped at the
    // first newline, so gate [38] on the second line was never seen and the
    // gate reported "enforced by no clause" for a gate that WAS cited.
    name: 'a multi-line Enforced by keeps every reference on every line',
    run: () => {
      const v = enforcedBy(
        '**Enforced by:** gate `[8]`,\nwith the patterns proven by\n`scripts/x.mjs` (gate `[38]`)\n\n**Next:** y',
      );
      const refs = gateRefs(v ?? '');
      return refs.includes('8') && refs.includes('38');
    },
  },
  {
    name: 'gate refs are found including suffixed ids',
    run: () => {
      const r = gateRefs('gates `[7]`, `[7b]` and `[34b]`');
      return r.length === 3 && r.includes('7b') && r.includes('34b');
    },
  },
  {
    name: 'honest incomplete coverage wins even when a gate is also mentioned',
    run: () =>
      isUnenforced('`UNENFORCED` — gate `[12]` covers part of it') === true &&
      isUnenforced('PARTIALLY ENFORCED — gate `[8]` is a canary') === true &&
      isUnenforced('gate `[12]`') === false,
  },
  {
    name: 'path refs pick up scripts but not bare words',
    run: () => {
      const r = pathRefs('`scripts/check-gate-floors.mjs` and `UNENFORCED`');
      return r.length === 1 && r[0] === 'scripts/check-gate-floors.mjs';
    },
  },
  {
    name: 'Markdown is excluded from mechanical refs and retained as PROCESS evidence',
    run: () =>
      pathRefs('`docs/architecture/specs/API_DESIGN_SPEC.md`').length === 0 &&
      processPathRefs('`docs/architecture/specs/API_DESIGN_SPEC.md`')[0] ===
        'docs/architecture/specs/API_DESIGN_SPEC.md',
  },
  {
    // INV-VERIFY-022 / R121-25: the old existsSync-only branch accepted this
    // exact prose document as enforcement for an unrelated concurrency rule.
    name: 'an existing prose document cannot retire an UNENFORCED clause',
    run: () => {
      const result = classifyEnforcement(
        '`docs/architecture/specs/API_DESIGN_SPEC.md`',
        {
          gateIds: ['41'],
          mechanicalPaths: new Set(),
          processPaths: new Set(),
          fileExists: () => true,
        },
      );
      return (
        result.state === null &&
        result.problems.some((p) => p.includes('not a mechanical check'))
      );
    },
  },
  {
    name: 'an existing but unwired source file is not enforcement',
    run: () => {
      const result = classifyEnforcement('`scripts/unused-check.mjs`', {
        gateIds: [],
        mechanicalPaths: new Set(),
        processPaths: new Set(),
        fileExists: () => true,
      });
      return (
        result.state === null &&
        result.problems.some((p) => p.includes('no gate/workflow/hook'))
      );
    },
  },
  {
    name: 'only executed literal proof-registry bindings are reachable',
    run: () => {
      const source = "const PROOFS = [['scripts/check-pr-spec-contract.test.mjs', 99]]; " +
        "for (const [path, floor] of PROOFS) { spawnSync(process.execPath, ['--test', path]); }";
      const refs = sourceExecutionRefs('scripts/runner.mjs', source);
      const idle = sourceExecutionRefs('scripts/runner.mjs', source.replace(
        "spawnSync(process.execPath, ['--test', path])", "console.log(path)"));
      const outside = sourceExecutionRefs('scripts/runner.mjs',
        source.replace("spawnSync(process.execPath, ['--test', path])", "console.log(path)") +
        " function other(path) { spawnSync(process.execPath, ['--test', path]); }");
      const shadowed = sourceExecutionRefs('scripts/runner.mjs',
        "const PROOFS = [['scripts/check-pr-spec-contract.test.mjs', 99]]; " +
        "function other(PROOFS) { for (const [path] of PROOFS) { spawnSync('node', [path]); } }");
      const nested = sourceExecutionRefs('scripts/runner.mjs', `function run() { ${source} }`);
      return refs.includes('scripts/check-pr-spec-contract.test.mjs') && idle.length === 0 &&
        outside.length === 0 && shadowed.length === 0 &&
        nested.includes('scripts/check-pr-spec-contract.test.mjs');
    },
  },
  {
    name: 'a runner-wired executable script is mechanical enforcement',
    run: () => {
      const path = 'scripts/check.mjs';
      const result = classifyEnforcement(`\`${path}\``, {
        gateIds: [],
        mechanicalPaths: new Set([path]),
        processPaths: new Set(),
        fileExists: () => true,
      });
      return result.state === 'enforced' && result.problems.length === 0;
    },
  },
  {
    name: 'a suite-collected spec is mechanical enforcement',
    run: () => {
      const path = 'backend/src/example.spec.ts';
      const result = classifyEnforcement(`\`${path}\``, {
        gateIds: [],
        mechanicalPaths: new Set(),
        processPaths: new Set(),
        fileExists: () => true,
        isCollectedTest: (candidate) => candidate === path,
      });
      return result.state === 'enforced' && result.problems.length === 0;
    },
  },
  {
    name: 'the locked Edge wrapper collects Deno tests without a raw permission bypass',
    run: () =>
      collectedTest(
        'supabase/functions/example/example_test.ts',
        'bash scripts/test-edge-functions.sh supabase/functions/',
      ) &&
      !collectedTest(
        'supabase/functions/example/example_test.ts',
        'echo no edge suite',
      ),
  },
  {
    name: 'a backend package script is collected only when its invoked command reaches Jest',
    run: () => {
      const scripts = { 'test:integration': 'jest --config test/jest.json' };
      return packageScriptReachesJest({
        runnerText: 'npm run test:integration -- --forceExit',
        scriptName: 'test:integration',
        scripts,
      });
    },
  },
  {
    name: 'a Node wrapper that spawns the installed Jest binary is collected',
    run: () =>
      packageScriptReachesJest({
        runnerText: 'npm run test:cov',
        scriptName: 'test:cov',
        scripts: { 'test:cov': 'node scripts/coverage.js' },
        readLocalFile: () =>
          "const jestBin = join('node_modules', 'jest', 'bin', 'jest.js'); spawnSync(process.execPath, [jestBin]);",
      }),
  },
  {
    name: 'a named npm test script that no longer executes Jest is not collected',
    run: () =>
      !packageScriptReachesJest({
        runnerText: 'npm run test:cov',
        scriptName: 'test:cov',
        scripts: { 'test:cov': 'node scripts/coverage.js' },
        readLocalFile: () => "console.log('Jest would have run here');",
      }),
  },
  {
    name: 'a skill-wired agent document is tracked as PROCESS, not mechanical',
    run: () => {
      const path = '.claude/agents/prisma-schema-verifier.md';
      const result = classifyEnforcement(`\`${path}\``, {
        gateIds: [],
        mechanicalPaths: new Set(),
        processPaths: new Set([path]),
        fileExists: () => true,
      });
      return result.state === 'process' && result.problems.length === 0;
    },
  },
  {
    name: 'workflow trigger paths and comments are not executable run blocks',
    run: () => {
      const blocks = workflowRunBlocks(
        "on:\n  push:\n    paths: ['scripts/not-run.mjs']\n# scripts/comment.mjs\njobs:\n  check:\n    steps:\n      - run: node scripts/run.mjs\n",
      );
      return blocks.length === 1 && blocks[0] === 'node scripts/run.mjs';
    },
  },
  {
    // A gate declares itself by HEADING its echo with its id. The `hr;` prefix
    // and the absence of leading spaces are formatting; requiring them made
    // [14a], [14b] and [15b] — three gates with their own `fail=1` — invisible
    // to the loop that demands a clause per gate.
    name: 'sub-gate declarations are gates; prose cross-references are not',
    run: () => {
      const ids = parseGateIds(
        [
          'hr; echo "[1] a"',
          'echo "     [14a] CI rule audit (works in a fresh checkout):"',
          'echo "     [14b] LOCAL ONLY working-tree audit"',
          'hr; echo "[15a] Backend lint"',
          'echo "     [15b] Portal lint (the exact lint:ci command used by web CI)"',
          'echo "     Gate [11] ratchets try/catch-swallow blocks; gate [34] walks only"',
          'echo "     never ran flutter at all: gate [22] only checks the WORKFLOW\'s"',
          '',
        ].join('\n'),
      );
      return (
        ids.join(',') === '1,14a,14b,15a,15b' &&
        !ids.includes('11') &&
        !ids.includes('34') &&
        !ids.includes('22')
      );
    },
  },
  {
    name: 'duplicate gate banner labels are refused; unique labels are accepted',
    run: () => {
      const dup = duplicateGateProblems(
        parseGateIds(
          ['hr; echo "[58] a"', 'hr; echo "[59] b"', 'hr; echo "[58] c"', ''].join('\n'),
        ),
      );
      const unique = duplicateGateProblems(
        parseGateIds(
          ['hr; echo "[14a] a"', 'hr; echo "[14b] b"', 'hr; echo "[14] c"', ''].join('\n'),
        ),
      );
      return (
        dup.length === 1 &&
        dup[0].includes('[58]') &&
        dup[0].includes('INV-VERIFY-061') &&
        unique.length === 0
      );
    },
  },
  {
    name: 'every independently failing gate requires its exact citation',
    run: () => {
      const cited = new Set(['14', '15a']);
      return (
        gateIsCited('14', cited) === true &&
        gateIsCited('14a', cited) === false &&
        gateIsCited('14b', cited) === false &&
        gateIsCited('15a', cited) === true &&
        gateIsCited('15b', cited) === false &&
        gateIsCited('16', cited) === false
      );
    },
  },
  {
    name: 'a workflow-only enforcement script requires an exact clause citation',
    run: () => {
      const failures = uncitedWorkflowGateProblems(
        new Set(['scripts/a.mjs', 'scripts/b.py']),
        new Set(['scripts/a.mjs']),
      );
      return failures.length === 1 && failures[0].includes('scripts/b.py');
    },
  },
  {
    name: 'new UNENFORCED debt fails while frozen historical debt remains visible',
    run: () => {
      const baseline = {
        enforced: ['INV-A-001'],
        process: [],
        unenforced: ['INV-B-002'],
      };
      const failures = newUnenforcedClauseProblems(
        baseline,
        new Set(['INV-B-002', 'INV-C-003']),
        new Set(['INV-A-001', 'INV-B-002', 'INV-C-003']),
      );
      return failures.length === 1 && failures[0].includes('INV-C-003');
    },
  },
  {
    name: 'a missing falsifiability baseline is a failure, not an allowance',
    run: () =>
      falsifiabilityProblems(null, new Set(), new Set()).length === 1 &&
      falsifiabilityProblems({ falsifiable: [] }, new Set(), new Set())
        .length === 1,
  },
  {
    name: 'a clause may gain a falsification line but never lose one',
    run: () => {
      const baseline = {
        falsifiable: ['INV-A-001'],
        unfalsified: ['INV-B-002'],
      };
      const lost = falsifiabilityProblems(
        baseline,
        new Set(),
        new Set(['INV-A-001', 'INV-B-002']),
      );
      const gained = falsifiabilityProblems(
        baseline,
        new Set(['INV-A-001', 'INV-B-002']),
        new Set(),
      );
      return (
        lost.length === 1 &&
        lost[0].includes('INV-A-001') &&
        gained.length === 0
      );
    },
  },
  {
    name: 'a NEW clause with no falsification line fails; a grandfathered one does not',
    run: () => {
      const baseline = {
        falsifiable: ['INV-A-001'],
        unfalsified: ['INV-B-002'],
      };
      const brandNew = falsifiabilityProblems(
        baseline,
        new Set(['INV-A-001']),
        new Set(['INV-B-002', 'INV-C-003']),
      );
      const unchanged = falsifiabilityProblems(
        baseline,
        new Set(['INV-A-001']),
        new Set(['INV-B-002']),
      );
      return (
        brandNew.length === 1 &&
        brandNew[0].includes('INV-C-003') &&
        unchanged.length === 0
      );
    },
  },
  {
    name: 'a clause states its falsification only when it says so',
    run: () =>
      statesFalsification(
        '**Normative:** x MUST y.\n**Falsified by:** a run of Z printing W.\n',
      ) &&
      !statesFalsification(
        '**Normative:** x MUST y.\n**Enforced by:** gate `[1]`\n',
      ) &&
      // A mention inside prose is not the field.
      !statesFalsification(
        '**Normative:** falsified by nothing in particular.\n',
      ),
  },
  {
    name: 'a clause states its rationale only with an explicit Why field',
    run: () =>
      statesRationale(
        '**Normative:** x MUST y.\n**Why:** y protects the user.\n',
      ) &&
      !statesRationale(
        '**Normative:** x MUST y because it is useful.\n',
      ) &&
      !statesRationale(
        '**Normative:** the prose mentions why but has no field.\n',
      ),
  },
  {
    name: 'clause grammar rejects headings, duplicates, weak fields, and wrong order',
    run: () => {
      const happy = {
        id: 'INV-A-001',
        body: '**Applies to:** every test\n\n**Normative:** Every test MUST exercise product code.\n\n**Falsified by:** a product mutation leaving the test green.\n\n**Why:** Green tests otherwise provide false confidence.\n\n**Enforced by:** gate `[1]`',
      };
      const headingOnly = { id: 'INV-A-002', body: '' };
      const duplicate = {
        ...happy,
        id: 'INV-A-003',
        body: `${happy.body}\n\n**Why:** A second rationale must not be hidden.`,
      };
      const weak = {
        ...happy,
        id: 'INV-A-004',
        body: happy.body
          .replace('Every test MUST exercise product code.', 'Tests are useful.')
          .replace('a product mutation leaving the test green.', 'x'),
      };
      const wrongOrder = {
        ...happy,
        id: 'INV-A-005',
        body: happy.body.replace(
          '**Falsified by:** a product mutation leaving the test green.\n\n**Why:** Green tests otherwise provide false confidence.',
          '**Why:** Green tests otherwise provide false confidence.\n\n**Falsified by:** a product mutation leaving the test green.',
        ),
      };
      return (
        clauseStructureProblems(happy).length === 0 &&
        clauseStructureProblems(headingOnly).length === 5 &&
        clauseStructureProblems(duplicate).some((item) => item.includes('Why') && item.includes('found 2')) &&
        clauseStructureProblems(weak).some((item) => item.includes('MUST or MUST NOT')) &&
        clauseStructureProblems(weak).some((item) => item.includes('Falsified by') && item.includes('not substantive')) &&
        clauseStructureProblems(wrongOrder).some((item) => item.includes('canonical order'))
      );
    },
  },
  {
    // INV-VERIFY-002 / R121-25: a large workflow/agent corpus must not hide a
    // missing Husky tree. Each enforcement tree owns an independent floor.
    name: 'a missing enforcement tree fails even when every sibling exceeds its floor',
    run: () => {
      const failures = discoveryFloorProblems({
        workflowFiles: MIN_WORKFLOW_FILES + 100,
        workflowRunBlocks: MIN_WORKFLOW_RUN_BLOCKS + 100,
        workflowScriptRefs: MIN_WORKFLOW_SCRIPT_REFS + 100,
        huskyHooks: 0,
        registeredHookCommands: MIN_HOOK_COMMANDS + 100,
        processAgents: MIN_PROCESS_AGENTS + 100,
        processSkills: MIN_PROCESS_SKILLS + 100,
        processControls: MIN_PROCESS_CONTROLS + 100,
      });
      return (
        failures.length === 1 && failures[0].includes('executable Husky hooks')
      );
    },
  },
  {
    // R-LIB1: a ruling the spec cites must exist and be indexed.
    name: 'an unindexed ruling file and a dead ruling citation both fail',
    run: () => {
      const spec = 'see `docs/architecture/rulings/R-A.md` and `docs/architecture/rulings/R-GONE.md`';
      const bad = rulingProblems(spec, ['README.md', 'R-A.md', 'R-B.md'], '[A](R-A.md)');
      const good = rulingProblems(spec.replace('R-GONE', 'R-A'), ['README.md', 'R-A.md'], '[A](R-A.md)');
      return (
        bad.length === 2 &&
        bad.some((item) => item.includes('R-B.md is not listed')) &&
        bad.some((item) => item.includes('R-GONE.md, which does not exist')) &&
        good.length === 0
      );
    },
  },
];

function selftest() {
  if (SELFTEST.length < 27) {
    console.error(
      `SELFTEST FAILED: only ${SELFTEST.length} cases remain (floor 27)`,
    );
    process.exit(1);
  }
  let bad = 0;
  for (const t of SELFTEST) {
    let ok = false;
    try {
      ok = t.run() === true;
    } catch (error) {
      ok = false;
      console.error(`SELFTEST THREW: ${t.name}: ${error.message}`);
    }
    if (!ok) {
      console.error(`SELFTEST FAILED: ${t.name}`);
      bad += 1;
    }
  }
  if (bad) process.exit(1);
  console.log(`PASS: ${SELFTEST.length} selftest cases`);
}

function main() {
  if (process.argv.includes('--selftest')) return selftest();

  if (!existsSync(SPEC_FILE)) {
    console.error(
      `FAIL: ${SPEC_FILE} is missing — the spec IS the gate's subject.`,
    );
    process.exit(1);
  }
  const md = readFileSync(SPEC_FILE, 'utf8');
  const sh = readFileSync(GATES_FILE, 'utf8');

  const clauses = parseClauses(md);
  const gateIds = parseGateIds(sh);

  if (clauses.length < MIN_CLAUSES) {
    console.error(
      `FAIL: parsed only ${clauses.length} clauses (floor ${MIN_CLAUSES}) — the spec shrank or the parser broke.`,
    );
    process.exit(1);
  }
  if (gateIds.length < MIN_GATES) {
    console.error(
      `FAIL: parsed only ${gateIds.length} gates (floor ${MIN_GATES}) — ${GATES_FILE} shrank or the parser broke.`,
    );
    process.exit(1);
  }

  const problems = [...duplicateGateProblems(gateIds)];
  problems.push(...rulingProblemsFromRepo(md));
  const mechanical = discoverMechanicalPaths();
  const processControls = discoverProcessPaths();
  const discoveryMetrics = {
    ...mechanical.metrics,
    ...processControls.metrics,
  };
  problems.push(...discoveryFloorProblems(discoveryMetrics));

  // --- Clause integrity -----------------------------------------------------
  const seen = new Map();
  const citedGates = new Set();
  const falsifiableIds = new Set();
  const unfalsifiedIds = new Set();
  const rationaleIds = new Set();
  const enforcedIds = new Set();
  const processIds = new Set();
  const unenforcedIds = new Set();
  const citedEnforcementPaths = new Set();

  for (const clause of clauses) {
    if (seen.has(clause.id)) {
      problems.push(
        `${clause.id} is defined twice — clause ids are stable and unique.`,
      );
    }
    seen.set(clause.id, clause);

    if (SUPERSEDED.test(clause.body)) continue;

    problems.push(...clauseStructureProblems(clause));

    if (statesFalsification(clause.body)) falsifiableIds.add(clause.id);
    else unfalsifiedIds.add(clause.id);
    if (statesRationale(clause.body)) rationaleIds.add(clause.id);
    else {
      problems.push(
        `${clause.id} has no **Why:** statement — a normative rule must identify the concrete risk or evidence that justifies its cost.`,
      );
    }

    const enforcement = enforcedBy(clause.body);
    if (!enforcement) {
      problems.push(`${clause.id} has no **Enforced by:** line.`);
      continue;
    }

    for (const g of gateRefs(enforcement)) citedGates.add(g);
    for (const path of pathRefs(enforcement)) {
      const normalized = normalizedRepoPath(path);
      if (normalized) citedEnforcementPaths.add(normalized);
    }
    const classification = classifyEnforcement(enforcement, {
      gateIds,
      mechanicalPaths: mechanical.paths,
      processPaths: processControls.paths,
      runnerText: mechanical.runnerText,
    });
    classification.problems.forEach((problem) =>
      problems.push(`${clause.id} ${problem}.`),
    );
    if (classification.state === 'enforced') enforcedIds.add(clause.id);
    if (classification.state === 'process') processIds.add(clause.id);
    if (classification.state === 'unenforced') unenforcedIds.add(clause.id);
  }

  // --- Every gate must have a clause ---------------------------------------
  for (const g of gateIds) {
    if (!gateIsCited(g, citedGates)) {
      problems.push(
        `gate [${g}] is enforced by no clause — add one to ${SPEC_FILE} saying which guarantee it protects.`,
      );
    }
  }
  problems.push(
    ...uncitedWorkflowGateProblems(
      mechanical.workflowOnlyScripts,
      citedEnforcementPaths,
    ),
  );

  // --- The enforcement-state ratchet ---------------------------------------
  const state = {
    _provenance:
      'R121-25 detector fix: mechanical, PROCESS, and UNENFORCED states are tracked separately; existing paths alone are not checks.',
    enforced: [...enforcedIds].sort(),
    process: [...processIds].sort(),
    unenforced: [...unenforcedIds].sort(),
  };

  let baseline = null;
  try {
    baseline = JSON.parse(readFileSync(BASELINE_FILE, 'utf8'));
  } catch {
    baseline = null;
  }
  if (!validClauseStateBaseline(baseline, ['enforced', 'process', 'unenforced'])) {
    problems.push(
      `${BASELINE_FILE} is missing or not the { enforced, process, unenforced } shape.`,
    );
  } else {
    const baselineEntries = [
      ...baseline.enforced,
      ...baseline.process,
      ...baseline.unenforced,
    ];
    const known = new Set(baselineEntries);
    if (known.size !== baselineEntries.length) {
      problems.push(
        `${BASELINE_FILE} assigns at least one clause to multiple states.`,
      );
    }
    for (const id of baseline.enforced) {
      if (!enforcedIds.has(id)) {
        problems.push(
          `${id} was mechanically ENFORCED and is now ${processIds.has(id) ? 'PROCESS' : 'UNENFORCED'}. A clause may gain enforcement, never lose it — restore the check or supersede the clause.`,
        );
      }
    }
    for (const id of baseline.process) {
      if (!processIds.has(id) && !enforcedIds.has(id)) {
        problems.push(
          `${id} was PROCESS-controlled and is now UNENFORCED. Process debt may become mechanical, never disappear.`,
        );
      }
    }
    for (const id of known) {
      if (!seen.has(id)) {
        problems.push(
          `${id} has disappeared from the spec. Clause ids are stable — retire a clause with "**SUPERSEDED BY <id>**", never by deleting it.`,
        );
      }
    }
    const newlyEnforced = [...enforcedIds].filter(
      (id) => baseline.unenforced.includes(id) || baseline.process.includes(id),
    );
    const newlyProcess = [...processIds].filter((id) =>
      baseline.unenforced.includes(id),
    );
    const brandNew = [...seen.keys()].filter((id) => !known.has(id));
    if (newlyEnforced.length) {
      console.log(`  newly enforced: ${newlyEnforced.join(', ')}`);
    }
    if (newlyProcess.length) {
      console.log(`  newly process-controlled: ${newlyProcess.join(', ')}`);
    }
    if (brandNew.length) {
      console.log(`  new clauses this round: ${brandNew.join(', ')}`);
    }
    problems.push(
      ...newUnenforcedClauseProblems(
        baseline,
        unenforcedIds,
        new Set(seen.keys()),
      ),
    );
  }

  // --- The falsifiability ratchet -------------------------------------------
  // "A clause is falsifiable: it names the observation that would prove a
  // violation" is one of the spec's own rules of construction, and gate [41] —
  // its only mechanical reader — never checked it. 32 of the clauses predate
  // the check, so this ratchets the STATE per clause exactly as the enforcement
  // ratchet does, rather than a count: a clause that names its falsification
  // can never stop naming it, and every clause written from now on must name
  // one. The historical gap stays visible instead of being back-filled with
  // invented observations or quietly forgiven.
  let falsifiabilityBaseline = null;
  try {
    falsifiabilityBaseline = JSON.parse(
      readFileSync(FALSIFIABILITY_BASELINE_FILE, 'utf8'),
    );
  } catch {
    falsifiabilityBaseline = null;
  }
  if (!validClauseStateBaseline(falsifiabilityBaseline, ['falsifiable', 'unfalsified'])) {
    problems.push(
      `${FALSIFIABILITY_BASELINE_FILE} is missing or not a sorted, unique clause-state baseline.`,
    );
  } else {
    problems.push(
      ...falsifiabilityProblems(
        falsifiabilityBaseline,
        falsifiableIds,
        unfalsifiedIds,
      ),
    );
  }
  const falsifiabilityState = {
    _provenance:
      'R122-L07: the spec requires every clause to be falsifiable and gate [41] never read that rule. State-ratcheted, not counted: pre-existing clauses without a **Falsified by:** line are recorded here and may never grow in number by adding NEW clauses to the list.',
    falsifiable: [...falsifiableIds].sort(),
    unfalsified: [...unfalsifiedIds].sort(),
  };

  console.log(
    `spec traceability: ${clauses.length} clauses, ${gateIds.length} gates, ` +
      `${enforcedIds.size} mechanical, ${processIds.size} PROCESS, ` +
      `${unenforcedIds.size} UNENFORCED, ` +
      `${falsifiableIds.size} falsifiable / ${unfalsifiedIds.size} not, ` +
      `${rationaleIds.size} justified`,
  );
  if (problems.length) {
    console.error('FAIL:');
    for (const p of problems) console.error(`  ${p}`);
    process.exit(1);
  }
  if (process.argv.includes('--update')) {
    const stateEntry = (baselinePath, current, keys, label) => ({
        baselinePath,
        current,
        parseBaseline: (text) => {
          const value = JSON.parse(text);
          if (!validClauseStateBaseline(value, keys)) {
            throw new Error('unsupported baseline shape');
          }
          return value;
        },
        // Every downgrade, disappearance, new UNENFORCED clause, and lost
        // falsification statement populated `problems` and returned above.
        // A remaining state change is therefore a clause-level tightening.
        compare: (next, prior) => ({
          regressions: [],
          improvements:
            JSON.stringify(next) === JSON.stringify(prior)
              ? []
              : ['validated clause state tightened'],
        }),
        serialize: (next) => `${JSON.stringify(next, null, 2)}\n`,
        label,
      });
    const bundle = updateShrinkOnlyRatchetBundle({
      entries: [
        stateEntry(
          BASELINE_FILE,
          state,
          ['enforced', 'process', 'unenforced'],
          'spec enforcement-state baseline',
        ),
        stateEntry(
          FALSIFIABILITY_BASELINE_FILE,
          falsifiabilityState,
          ['falsifiable', 'unfalsified'],
          'spec falsifiability baseline',
        ),
      ],
    });
    console.log(
      `baseline ${bundle.changed ? 'tightened' : 'unchanged'} -> ${state.enforced.length} mechanical, ` +
        `${state.process.length} PROCESS, ${state.unenforced.length} UNENFORCED, ` +
        `${falsifiabilityState.falsifiable.length} falsifiable`,
    );
    return;
  }
  console.log('PASS');
}

if (import.meta.url === `file://${process.argv[1]}`) main();
