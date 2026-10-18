#!/usr/bin/env node
/**
 * INV-AUTHZ-031 — total, generated operation catalogue (ADR-007 §1/§3).
 *
 * Every executable entry point gets exactly one immutable
 * `catalogue_operation_id`:
 *
 *   http.<ControllerClass>.<handler>   each Nest route handler (static AST)
 *   edge.<function>                    each supabase/functions/<fn>/index.ts
 *   cron.<path-segments>               each Vercel cron in backend/vercel.json
 *   queue.<queue>.<job>                each job type a processor dispatches
 *   startup.<Class>.<effect>           each startup hook mutating a provider
 *
 * The inventory is static and independent of the Nest runtime; it is
 * cross-checked against the deterministic OpenAPI export (gate [26]) so the
 * runtime metadata confirms every published handler, and the release guard
 * refuses any handler it cannot find here. Catalogue membership confers no
 * availability: the default availability class is DISABLED, and only a
 * verified, signed, owner-approved profile can enable a classified operation.
 *
 * Identifiers are immutable (ADR-007 §1). Every identifier ever issued stays in
 * the append-only ledger `issued-operation-ids.json`. Both --check and --write
 * reconcile it against the fresh catalogue and the retired list, and against
 * the ledger and retired list at HEAD and at every committed version reachable
 * from HEAD (read from git, never from the working tree).
 *
 * Usage:
 *   node scripts/release-authority/operation-catalogue.mjs --check     (default)
 *   node scripts/release-authority/operation-catalogue.mjs --write
 *   node scripts/release-authority/operation-catalogue.mjs --write --bootstrap
 *   node scripts/release-authority/operation-catalogue.mjs --selftest
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

export const PATHS = Object.freeze({
  backendSrc: 'backend/src',
  edgeRoot: 'supabase/functions',
  vercel: 'backend/vercel.json',
  openapi: 'backend/openapi.json',
  appSetup: 'backend/src/app-setup.ts',
  queueConstants: 'backend/src/queues/queue.constants.ts',
  queueDrain: 'backend/src/queues/job-drain.service.ts',
  queueProcessors: 'backend/src/queues/processors',
  output: 'backend/src/release-authority/operation-catalogue.generated.ts',
  retired: 'backend/src/release-authority/retired-operation-ids.ts',
  ledger: 'backend/src/release-authority/issued-operation-ids.json',
});

export const SCHEMA = 'brightpath.operation-catalogue/v1';
export const GLOBAL_PREFIX = 'api/v1';
/** The one route that drains the durable queue; its jobs are its children. */
export const QUEUE_DISPATCH_ROUTE = 'http.JobQueueController.drain';

/**
 * INV-VERIFY-002: a walk that finds nothing is not a pass. Each root has its
 * own floor, set just under the measured 2026-10-07 values.
 */
export const MIN_CONTROLLERS = 400;
export const MIN_HTTP_OPERATIONS = 1500;
export const MIN_EDGE_ENTRYPOINTS = 60;
export const MIN_SCHEDULES = 5;
export const MIN_QUEUE_JOBS = 8;
export const MIN_STARTUP_HOOK_FILES = 5;
export const MIN_QUEUE_PROCESSORS = 4;

/**
 * Every class with a Nest lifecycle hook must be classified here. Only a hook
 * that mutates an external provider is an executable effect and therefore a
 * catalogue entry; the others construct clients or local timers. An unlisted
 * hook, or a listed file that no longer has one, fails closed.
 */
export const STARTUP_HOOKS = Object.freeze({
  'backend/src/search/search.service.ts': {
    id: 'startup.SearchService.initializeIndexes',
    effect: 'PROVIDER_MUTATION',
  },
  'backend/src/cache/cache.service.ts': { effect: 'PROCESS_LOCAL_TIMER' },
  'backend/src/prisma/prisma.service.ts': { effect: 'CLIENT_CONNECT' },
  'backend/src/supabase/supabase.service.ts': { effect: 'CLIENT_INIT' },
  'backend/src/common/monitoring/sentry.service.ts': { effect: 'CLIENT_INIT' },
  'backend/src/notifications/notification-push.service.ts': { effect: 'CLIENT_INIT' },
  'backend/src/notifications/notification.service.ts': { effect: 'DELEGATES_TO_PUSH_CLIENT_INIT' },
});

/**
 * Composite decorators (applyDecorators) that add guards. Each is expanded
 * into the guard list of every handler it decorates. A composite that adds a
 * guard but is missing here, or whose guard set drifts from this table, fails
 * closed; a composite may never add a route, @Controller, @Public or a
 * release probe.
 */
export const KNOWN_COMPOSITES = Object.freeze({
  RequireMobileMoney: Object.freeze({
    source: 'backend/src/finance/mobile-money-entitlement.guard.ts',
    guards: Object.freeze(['MobileMoneyEntitlementGuard']),
  }),
});

const ROUTE_DECORATORS = new Map([
  ['Get', 'GET'],
  ['Post', 'POST'],
  ['Put', 'PUT'],
  ['Patch', 'PATCH'],
  ['Delete', 'DELETE'],
]);
// Streaming and wildcard routes need declared byte/chunk bounds (ADR-007 §7)
// or method semantics this catalogue does not model yet; refuse them.
const UNSUPPORTED_ROUTE_DECORATORS = new Set(['Sse', 'All', 'Head', 'Options', 'Search']);
const NEST_COMMON = '@nestjs/common';

// ---------------------------------------------------------------------------
// Small AST helpers
// ---------------------------------------------------------------------------

function parse(path, text) {
  return ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
}

/** local identifier -> { imported, module } for every named import. */
function importTable(sourceFile) {
  const table = new Map();
  for (const statement of sourceFile.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) {
      continue;
    }
    const bindings = statement.importClause?.namedBindings;
    if (!bindings || !ts.isNamedImports(bindings)) continue;
    for (const element of bindings.elements) {
      table.set(element.name.text, {
        imported: element.propertyName?.text ?? element.name.text,
        module: statement.moduleSpecifier.text,
      });
    }
  }
  return table;
}

function decoratorsOf(node) {
  return ts.canHaveDecorators(node) ? (ts.getDecorators(node) ?? []) : [];
}

/** The imported (canonical) name of a decorator call, honoring aliases. */
function decoratorName(decorator, imports) {
  const expression = decorator.expression;
  const callee = ts.isCallExpression(expression) ? expression.expression : expression;
  if (!ts.isIdentifier(callee)) return { name: undefined, module: undefined };
  const imported = imports.get(callee.text);
  return imported
    ? { name: imported.imported, module: imported.module }
    : { name: callee.text, module: undefined };
}

function decoratorArguments(decorator) {
  return ts.isCallExpression(decorator.expression) ? [...decorator.expression.arguments] : [];
}

function stringValue(node) {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  return undefined;
}

function joinRoute(controllerPath, routePath) {
  const segments = [GLOBAL_PREFIX, controllerPath, routePath]
    .map((segment) => segment.replace(/^\/+|\/+$/g, ''))
    .filter((segment) => segment.length > 0);
  return `/${segments.join('/')}`.replace(/\/{2,}/g, '/');
}

function sortedUnique(values) {
  return [...new Set(values)].sort();
}

// ---------------------------------------------------------------------------
// HTTP route handlers
// ---------------------------------------------------------------------------

function controllerPath(decorator, location, problems) {
  const args = decoratorArguments(decorator);
  if (args.length === 0) return '';
  if (args.length === 1) {
    const literal = stringValue(args[0]);
    if (literal !== undefined) return literal;
    if (ts.isObjectLiteralExpression(args[0])) {
      const properties = args[0].properties;
      const names = properties.map((property) => property.name?.getText());
      const pathProperty = properties.find(
        (property) => ts.isPropertyAssignment(property) && property.name.getText() === 'path',
      );
      const literalPath = pathProperty ? stringValue(pathProperty.initializer) : undefined;
      if (names.length === 1 && literalPath !== undefined) return literalPath;
    }
  }
  problems.push(`${location}: @Controller path must be absent or one string literal.`);
  return undefined;
}

function routePaths(decorator, location, problems) {
  const args = decoratorArguments(decorator);
  if (args.length === 0) return [''];
  if (args.length === 1) {
    const literal = stringValue(args[0]);
    if (literal !== undefined) return [literal];
    if (ts.isArrayLiteralExpression(args[0]) && args[0].elements.length > 0) {
      const values = args[0].elements.map(stringValue);
      if (values.every((value) => value !== undefined)) return values;
    }
  }
  problems.push(`${location}: route path must be absent, a string literal or an array of literals.`);
  return undefined;
}

function guardNames(decorators, imports, location, problems, composites = KNOWN_COMPOSITES) {
  const names = [];
  for (const decorator of decorators) {
    const { name, module } = decoratorName(decorator, imports);
    if (Object.hasOwn(composites, name)) {
      names.push(...composites[name].guards);
      continue;
    }
    if (name !== 'UseGuards' || module !== NEST_COMMON) continue;
    for (const argument of decoratorArguments(decorator)) {
      const target = ts.isNewExpression(argument) ? argument.expression : argument;
      if (!ts.isIdentifier(target)) {
        problems.push(`${location}: @UseGuards arguments must be guard identifiers.`);
        continue;
      }
      names.push(imports.get(target.text)?.imported ?? target.text);
    }
  }
  return names;
}

function hasDecorator(decorators, imports, wanted) {
  return decorators.some((decorator) => decoratorName(decorator, imports).name === wanted);
}

/** Ordered: the first matching class wins; machine secrets beat @Public. */
export function authenticationClass({ guards, isPublic, isProbe }) {
  if (isProbe) return 'RELEASE_PROBE';
  if (guards.includes('CronSecretGuard')) return 'CRON_SECRET';
  if (guards.includes('ServiceRoleBearerGuard')) return 'SERVICE_ROLE_BEARER';
  if (guards.includes('AuthHookSecretGuard')) return 'AUTH_HOOK_SECRET';
  if (isPublic) return 'PUBLIC';
  if (guards.includes('SupabaseGuard')) return 'USER_SESSION';
  return 'UNRESOLVED';
}

/**
 * Parse controller sources. `sources` maps a repo-relative path to its text;
 * only files containing a Nest `@Controller` are expected.
 */
export function httpOperationsFromSources(sources) {
  const operations = [];
  const problems = [];
  let controllers = 0;
  for (const [path, text] of Object.entries(sources).sort(([a], [b]) => a.localeCompare(b))) {
    const sourceFile = parse(path, text);
    if (sourceFile.parseDiagnostics.length > 0) {
      problems.push(`${path}: cannot be parsed for the operation catalogue.`);
      continue;
    }
    const imports = importTable(sourceFile);
    const visit = (node) => {
      if (ts.isClassDeclaration(node)) {
        const classDecorators = decoratorsOf(node);
        const controllerDecorator = classDecorators.find((decorator) => {
          const { name, module } = decoratorName(decorator, imports);
          return name === 'Controller' && module === NEST_COMMON;
        });
        if (controllerDecorator) {
          controllers += 1;
          collectController(node, classDecorators, controllerDecorator, path, imports, operations, problems);
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(sourceFile);
  }
  return { operations, problems, controllers };
}

function collectController(node, classDecorators, controllerDecorator, path, imports, operations, problems) {
  if (!node.name) {
    problems.push(`${path}: an anonymous controller class cannot carry a stable identifier.`);
    return;
  }
  const className = node.name.text;
  const location = `${path}:${className}`;
  const basePath = controllerPath(controllerDecorator, location, problems);
  if (basePath === undefined) return;
  const classGuards = guardNames(classDecorators, imports, location, problems);
  const classPublic = hasDecorator(classDecorators, imports, 'Public');
  const classProbe = hasDecorator(classDecorators, imports, 'ReleaseAuthorityProbe');
  const classExcluded = hasDecorator(classDecorators, imports, 'ApiExcludeController');
  const classSkipThrottle = hasDecorator(classDecorators, imports, 'SkipThrottle');
  const classThrottle = hasDecorator(classDecorators, imports, 'Throttle');

  for (const member of node.members) {
    if (!ts.isMethodDeclaration(member)) continue;
    const memberDecorators = decoratorsOf(member);
    const routes = [];
    for (const decorator of memberDecorators) {
      const { name, module } = decoratorName(decorator, imports);
      if (module !== NEST_COMMON) continue;
      if (UNSUPPORTED_ROUTE_DECORATORS.has(name)) {
        problems.push(`${location}: @${name} routes are not supported by the release catalogue.`);
        continue;
      }
      if (!ROUTE_DECORATORS.has(name)) continue;
      routes.push({ method: ROUTE_DECORATORS.get(name), decorator });
    }
    if (routes.length === 0) continue;
    if (!ts.isIdentifier(member.name)) {
      problems.push(`${location}: a route handler needs a plain identifier name.`);
      continue;
    }
    const handler = member.name.text;
    const handlerLocation = `${location}.${handler}`;
    const bindings = [];
    for (const route of routes) {
      const paths = routePaths(route.decorator, handlerLocation, problems);
      if (!paths) continue;
      for (const routePath of paths) bindings.push([route.method, joinRoute(basePath, routePath)]);
    }
    if (bindings.length === 0) continue;
    const guards = sortedUnique([
      ...classGuards,
      ...guardNames(memberDecorators, imports, handlerLocation, problems),
    ]);
    const isPublic = classPublic || hasDecorator(memberDecorators, imports, 'Public');
    const isProbe = classProbe || hasDecorator(memberDecorators, imports, 'ReleaseAuthorityProbe');
    const excluded = classExcluded || hasDecorator(memberDecorators, imports, 'ApiExcludeEndpoint');
    const skipThrottle = classSkipThrottle || hasDecorator(memberDecorators, imports, 'SkipThrottle');
    const customThrottle = classThrottle || hasDecorator(memberDecorators, imports, 'Throttle');
    operations.push({
      id: `http.${className}.${handler}`,
      kind: 'HTTP_ROUTE',
      auth: authenticationClass({ guards, isPublic, isProbe }),
      bindings: bindings.sort((a, b) => `${a[1]} ${a[0]}`.localeCompare(`${b[1]} ${b[0]}`)),
      source: path,
      handler: null,
      published: !excluded,
      guards,
      throttle: skipThrottle ? 'SKIPPED' : customThrottle ? 'CUSTOM' : 'GLOBAL',
      children: [],
    });
  }
}

function enclosingDeclarationName(node) {
  for (let current = node.parent; current; current = current.parent) {
    if ((ts.isVariableDeclaration(current) || ts.isFunctionDeclaration(current)) && current.name && ts.isIdentifier(current.name)) {
      return current.name.text;
    }
  }
  return undefined;
}

/**
 * applyDecorators may compose documentation freely. It may add guards only as
 * a KNOWN_COMPOSITES entry with the exact guard set, and it may never compose
 * a route, @Controller, @Public or a release probe.
 */
export function compositeDecoratorProblems(sources, composites = KNOWN_COMPOSITES) {
  const problems = [];
  const forbidden = new Set(['Controller', ...ROUTE_DECORATORS.keys(), ...UNSUPPORTED_ROUTE_DECORATORS, 'Public', 'ReleaseAuthorityProbe']);
  const seen = new Set();
  for (const [path, text] of Object.entries(sources)) {
    if (!text.includes('applyDecorators')) continue;
    const sourceFile = parse(path, text);
    const imports = importTable(sourceFile);
    const resolved = (identifier) => imports.get(identifier.text)?.imported ?? identifier.text;
    const visit = (node) => {
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && resolved(node.expression) === 'applyDecorators') {
        const owner = enclosingDeclarationName(node) ?? '<anonymous>';
        const guards = [];
        for (const argument of node.arguments) {
          const callee = ts.isCallExpression(argument) ? argument.expression : argument;
          const name = ts.isIdentifier(callee) ? resolved(callee) : undefined;
          if (name && forbidden.has(name)) {
            problems.push(`${path}: ${owner} composes @${name}, which would hide it from the operation catalogue.`);
          }
          if (name === 'UseGuards' && ts.isCallExpression(argument)) {
            for (const guard of argument.arguments) {
              guards.push(ts.isIdentifier(guard) ? resolved(guard) : guard.getText());
            }
          }
        }
        if (guards.length > 0) {
          const known = Object.hasOwn(composites, owner) ? composites[owner] : undefined;
          if (!known || known.source !== path || JSON.stringify(sortedUnique(guards)) !== JSON.stringify(sortedUnique(known.guards))) {
            problems.push(`${path}: ${owner} composes @UseGuards(${guards.join(', ')}) without a matching KNOWN_COMPOSITES entry.`);
          } else {
            seen.add(owner);
          }
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(sourceFile);
  }
  for (const name of Object.keys(composites)) {
    if (!seen.has(name)) problems.push(`KNOWN_COMPOSITES lists ${name}, which no longer composes its declared guards.`);
  }
  return problems;
}

export function globalPrefixProblems(appSetupText) {
  return appSetupText.includes(`app.setGlobalPrefix('${GLOBAL_PREFIX}');`)
    ? []
    : [`${PATHS.appSetup} no longer sets the '${GLOBAL_PREFIX}' prefix the catalogue assumes.`];
}

// ---------------------------------------------------------------------------
// Edge, cron, queue and startup inventories
// ---------------------------------------------------------------------------

export function edgeOperations(functionNames) {
  const operations = sortedUnique(functionNames).map((name) => ({
    id: `edge.${name}`,
    kind: 'EDGE_FUNCTION',
    auth: 'EDGE_CONTAINED',
    bindings: [['EDGE', `${PATHS.edgeRoot}/${name}/index.ts`]],
    source: `${PATHS.edgeRoot}/${name}/index.ts`,
    handler: null,
    published: false,
    guards: [],
    throttle: null,
    children: [],
  }));
  return { operations, problems: [] };
}

export function scheduleOperations(vercelConfig) {
  const problems = [];
  const operations = [];
  const crons = Array.isArray(vercelConfig?.crons) ? vercelConfig.crons : null;
  if (!crons) return { operations, problems: [`${PATHS.vercel} has no crons array.`] };
  const seen = new Set();
  for (const cron of crons) {
    if (typeof cron?.path !== 'string' || typeof cron?.schedule !== 'string') {
      problems.push(`${PATHS.vercel}: every cron needs a string path and schedule.`);
      continue;
    }
    const prefix = `/${GLOBAL_PREFIX}/`;
    if (!cron.path.startsWith(prefix) || !/^[a-z0-9/-]+$/.test(cron.path)) {
      problems.push(`${PATHS.vercel}: cron path ${cron.path} must be a literal ${prefix} route.`);
      continue;
    }
    if (seen.has(cron.path)) {
      problems.push(`${PATHS.vercel}: cron path ${cron.path} is scheduled twice.`);
      continue;
    }
    seen.add(cron.path);
    operations.push({
      id: `cron.${cron.path.slice(prefix.length).split('/').join('.')}`,
      kind: 'SCHEDULE',
      auth: 'SCHEDULER',
      bindings: [['CRON', cron.schedule]],
      source: PATHS.vercel,
      handler: cron.path,
      published: false,
      guards: [],
      throttle: null,
      children: [],
    });
  }
  return { operations: operations.sort((a, b) => a.id.localeCompare(b.id)), problems };
}

function switchCases(node, discriminantText) {
  const cases = [];
  const visit = (child) => {
    if (ts.isSwitchStatement(child) && child.expression.getText() === discriminantText) {
      for (const clause of child.caseBlock.clauses) {
        if (ts.isCaseClause(clause)) cases.push(clause);
      }
    }
    ts.forEachChild(child, visit);
  };
  visit(node);
  return cases;
}

/**
 * Queue jobs: QUEUE_NAMES constants -> drain dispatch `case QUEUE_NAMES.X` ->
 * `this.<processor>.process` -> constructor type -> processor class ->
 * `switch (job.name)` string cases.
 */
export function queueOperations({ constants, drain, processors }) {
  const problems = [];
  const operations = [];
  const queueNames = new Map();
  const constantsFile = parse(PATHS.queueConstants, constants);
  const visitConstants = (node) => {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text === 'QUEUE_NAMES' &&
      node.initializer &&
      ts.isObjectLiteralExpression(node.initializer)
    ) {
      for (const property of node.initializer.properties) {
        const value = ts.isPropertyAssignment(property) ? stringValue(property.initializer) : undefined;
        if (value === undefined) problems.push(`${PATHS.queueConstants}: QUEUE_NAMES values must be literals.`);
        else queueNames.set(property.name.getText(), value);
      }
    }
    ts.forEachChild(node, visitConstants);
  };
  visitConstants(constantsFile);
  if (queueNames.size === 0) problems.push(`${PATHS.queueConstants}: QUEUE_NAMES was not found.`);

  const drainFile = parse(PATHS.queueDrain, drain);
  const propertyTypes = new Map();
  const visitDrain = (node) => {
    if (ts.isConstructorDeclaration(node)) {
      for (const parameter of node.parameters) {
        if (ts.isIdentifier(parameter.name) && parameter.type && ts.isTypeReferenceNode(parameter.type)) {
          propertyTypes.set(parameter.name.text, parameter.type.typeName.getText());
        }
      }
    }
    ts.forEachChild(node, visitDrain);
  };
  visitDrain(drainFile);
  const dispatch = new Map();
  for (const clause of switchCases(drainFile, 'job.queue')) {
    const key = clause.expression.getText().replace(/^QUEUE_NAMES\./, '');
    const call = clause.statements
      .map((statement) => statement.getText())
      .join(' ')
      .match(/this\.(\w+)\.process\(/);
    if (!call) {
      problems.push(`${PATHS.queueDrain}: queue case ${key} does not dispatch to a processor.`);
      continue;
    }
    dispatch.set(key, propertyTypes.get(call[1]));
  }

  const processorClasses = new Map();
  for (const [path, text] of Object.entries(processors)) {
    const file = parse(path, text);
    for (const statement of file.statements) {
      if (ts.isClassDeclaration(statement) && statement.name) {
        processorClasses.set(statement.name.text, { path, node: statement });
      }
    }
  }

  for (const [key, queue] of [...queueNames].sort(([a], [b]) => a.localeCompare(b))) {
    const className = dispatch.get(key);
    if (!className) {
      problems.push(`${PATHS.queueDrain}: queue ${queue} has no dispatch case or processor type.`);
      continue;
    }
    const processor = processorClasses.get(className);
    if (!processor) {
      problems.push(`${PATHS.queueProcessors}: processor class ${className} for queue ${queue} was not found.`);
      continue;
    }
    const jobs = switchCases(processor.node, 'job.name').map((clause) => stringValue(clause.expression));
    if (jobs.length === 0 || jobs.some((job) => job === undefined)) {
      problems.push(`${processor.path}: ${className} must dispatch literal job names through switch (job.name).`);
      continue;
    }
    if (new Set(jobs).size !== jobs.length) {
      problems.push(`${processor.path}: ${className} repeats a job name.`);
    }
    for (const job of sortedUnique(jobs)) {
      operations.push({
        id: `queue.${queue}.${job}`,
        kind: 'QUEUE_JOB',
        auth: 'WORKER',
        bindings: [['QUEUE', `${queue}:${job}`]],
        source: processor.path,
        handler: `${className}:${job}`,
        published: false,
        guards: [],
        throttle: null,
        children: [],
      });
    }
  }
  return { operations, problems, processors: processorClasses.size };
}

const LIFECYCLE_HOOKS = new Set(['onModuleInit', 'onApplicationBootstrap']);

export function startupOperations(sourcesWithHooks, table = STARTUP_HOOKS) {
  const problems = [];
  const operations = [];
  const hooked = new Set();
  for (const [path, text] of Object.entries(sourcesWithHooks)) {
    const file = parse(path, text);
    let found = false;
    const visit = (node) => {
      if (
        ts.isMethodDeclaration(node) &&
        ts.isIdentifier(node.name) &&
        LIFECYCLE_HOOKS.has(node.name.text) &&
        ts.isClassDeclaration(node.parent)
      ) {
        found = true;
      }
      ts.forEachChild(node, visit);
    };
    visit(file);
    if (found) hooked.add(path);
  }
  for (const path of [...hooked].sort()) {
    const entry = table[path];
    if (!entry) {
      problems.push(`${path}: unclassified startup hook; classify it in STARTUP_HOOKS (catalogue it if it mutates a provider).`);
      continue;
    }
    if (entry.effect === 'PROVIDER_MUTATION') {
      operations.push({
        id: entry.id,
        kind: 'STARTUP_EFFECT',
        auth: 'STARTUP',
        bindings: [['STARTUP', path]],
        source: path,
        handler: entry.id.slice('startup.'.length),
        published: false,
        guards: [],
        throttle: null,
        children: [],
      });
    }
  }
  for (const path of Object.keys(table).sort()) {
    if (!hooked.has(path)) problems.push(`${path}: STARTUP_HOOKS lists a file without a lifecycle hook.`);
  }
  return { operations, problems, files: hooked.size };
}

// ---------------------------------------------------------------------------
// Assembly, cross-checks and retirement
// ---------------------------------------------------------------------------

export function assembleCatalogue({ http, edge, schedules, queue, startup, retired, queueDispatchRoute = QUEUE_DISPATCH_ROUTE }) {
  const problems = [];
  const entries = [
    ...http.operations,
    ...edge.operations,
    ...schedules.operations,
    ...queue.operations,
    ...startup.operations,
  ].map((entry) => structuredClone(entry));
  const byId = new Map();
  for (const entry of entries) {
    if (byId.has(entry.id)) problems.push(`duplicate catalogue_operation_id ${entry.id} (${byId.get(entry.id).source} and ${entry.source}).`);
    else byId.set(entry.id, entry);
  }

  for (const schedule of entries.filter((entry) => entry.kind === 'SCHEDULE')) {
    const targets = entries.filter(
      (entry) =>
        entry.kind === 'HTTP_ROUTE' &&
        entry.bindings.some(([method, path]) => method === 'GET' && path === schedule.handler),
    );
    if (targets.length !== 1) {
      problems.push(`${schedule.id}: cron path ${schedule.handler} resolves to ${targets.length} GET route handlers (expected exactly 1).`);
      continue;
    }
    if (targets[0].auth !== 'CRON_SECRET') {
      problems.push(`${schedule.id}: cron route ${targets[0].id} is ${targets[0].auth}, not CRON_SECRET.`);
      continue;
    }
    schedule.children = [targets[0].id];
  }

  const queueJobs = entries.filter((entry) => entry.kind === 'QUEUE_JOB').map((entry) => entry.id);
  const dispatcher = byId.get(queueDispatchRoute);
  if (!dispatcher || dispatcher.kind !== 'HTTP_ROUTE') {
    problems.push(`queue dispatch route ${queueDispatchRoute} is not a catalogued HTTP handler.`);
  } else {
    dispatcher.children = sortedUnique([...dispatcher.children, ...queueJobs]);
  }

  for (const id of retired) {
    if (byId.has(id)) problems.push(`retired catalogue_operation_id ${id} was reused; identifiers are immutable.`);
  }

  entries.sort((a, b) => a.id.localeCompare(b.id));
  const counts = {
    http: entries.filter((entry) => entry.kind === 'HTTP_ROUTE').length,
    edge: entries.filter((entry) => entry.kind === 'EDGE_FUNCTION').length,
    schedule: entries.filter((entry) => entry.kind === 'SCHEDULE').length,
    queue: entries.filter((entry) => entry.kind === 'QUEUE_JOB').length,
    startup: entries.filter((entry) => entry.kind === 'STARTUP_EFFECT').length,
    total: entries.length,
  };
  return {
    catalogue: {
      schema: SCHEMA,
      default_availability: 'DISABLED',
      global_prefix: `/${GLOBAL_PREFIX}`,
      counts,
      retired: sortedUnique(retired),
      entries,
    },
    problems,
  };
}

const OPENAPI_METHODS = ['get', 'put', 'post', 'delete', 'patch', 'options', 'head', 'trace'];

/** Every published operation is exactly one catalogued handler, and vice versa. */
export function openApiProblems(catalogue, openapi) {
  const problems = [];
  const published = new Map();
  for (const [path, item] of Object.entries(openapi?.paths ?? {})) {
    for (const method of OPENAPI_METHODS) {
      const operation = item?.[method];
      if (!operation) continue;
      const operationId = operation.operationId;
      if (typeof operationId !== 'string' || !/^[A-Za-z0-9]+_[A-Za-z0-9]+$/.test(operationId)) {
        problems.push(`OpenAPI ${method.toUpperCase()} ${path} has no Controller_method operationId.`);
        continue;
      }
      const binding = `${method.toUpperCase()} ${path}`;
      published.set(operationId, [...(published.get(operationId) ?? []), binding]);
    }
  }
  const http = catalogue.entries.filter((entry) => entry.kind === 'HTTP_ROUTE');
  const catalogued = new Set();
  for (const entry of http) {
    const operationId = entry.id.slice('http.'.length).replace('.', '_');
    if (!entry.published) {
      if (published.has(operationId)) {
        problems.push(`${entry.id} is excluded from OpenAPI by decorator but appears in backend/openapi.json.`);
      }
      continue;
    }
    catalogued.add(operationId);
    const expected = entry.bindings
      .map(([method, path]) => `${method} ${path.replace(/:([A-Za-z0-9_]+)/g, '{$1}')}`)
      .sort();
    const actual = (published.get(operationId) ?? []).sort();
    if (actual.length === 0) {
      problems.push(`${entry.id} is published by its decorators but absent from backend/openapi.json (stale export or unregistered controller).`);
    } else if (JSON.stringify(expected) !== JSON.stringify(actual)) {
      problems.push(`${entry.id} bindings ${expected.join(', ')} differ from OpenAPI ${actual.join(', ')}.`);
    }
  }
  for (const operationId of published.keys()) {
    if (!catalogued.has(operationId)) problems.push(`OpenAPI operation ${operationId} has no catalogue entry.`);
  }
  return problems;
}

// ---------------------------------------------------------------------------
// Issued-identifier ledger (append-only) and its git anchors
// ---------------------------------------------------------------------------

export const LEDGER_SCHEMA = 'brightpath.issued-operation-ids/v1';
export const LEDGER_POLICY =
  'Append-only. Every catalogue_operation_id ever issued stays here forever. Retire a removed operation in retired-operation-ids.ts; never delete or rename an entry.';
const OPERATION_ID = /^(?:http|edge|cron|queue|startup)\.[A-Za-z0-9._-]+$/;

export function renderLedger(ids) {
  const document = { schema: LEDGER_SCHEMA, policy: LEDGER_POLICY, ids: sortedUnique(ids) };
  return `${JSON.stringify(document, null, 2)}\n`;
}

/** Strict parse; `canonical` is false when the text is not exactly the rendered form. */
export function parseLedger(text) {
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    return { ids: [], problems: [`${PATHS.ledger} is not valid JSON.`], canonical: false };
  }
  if (
    typeof value !== 'object' ||
    value === null ||
    Array.isArray(value) ||
    JSON.stringify(Object.keys(value).sort()) !== '["ids","policy","schema"]'
  ) {
    return { ids: [], problems: [`${PATHS.ledger} must have exactly the keys schema, policy and ids.`], canonical: false };
  }
  const problems = [];
  if (value.schema !== LEDGER_SCHEMA) problems.push(`${PATHS.ledger} has an unknown schema.`);
  if (value.policy !== LEDGER_POLICY) problems.push(`${PATHS.ledger} policy text was changed.`);
  const ids = value.ids;
  if (!Array.isArray(ids) || ids.some((id) => typeof id !== 'string' || !OPERATION_ID.test(id))) {
    problems.push(`${PATHS.ledger} ids must all be catalogue_operation_id strings.`);
    return { ids: [], problems, canonical: false };
  }
  return { ids, problems, canonical: problems.length === 0 && text === renderLedger(ids) };
}

/**
 * Per-tree reconciliation. Every issued identifier is live or retired; every
 * live identifier was issued; only an issued identifier can be retired.
 */
export function ledgerProblems({ ledger, fresh, retired }) {
  const issued = new Set(ledger);
  const live = new Set(fresh);
  const retiredSet = new Set(retired);
  return [
    ...ledger
      .filter((id) => !live.has(id) && !retiredSet.has(id))
      .map((id) => `${id} disappeared without retirement; add it to RETIRED_OPERATION_IDS in ${PATHS.retired}.`),
    ...fresh
      .filter((id) => !issued.has(id))
      .map((id) => `${id} is not recorded in ${PATHS.ledger}; run --write to append it.`),
    ...retired
      .filter((id) => !issued.has(id))
      .map((id) => `retired ${id} was never issued; it is absent from ${PATHS.ledger}.`),
  ].sort();
}

/**
 * Nothing committed may leave the ledger or the retired list. `anchors` are
 * read from git (HEAD first, then committed versions newest first); each
 * identifier is reported once, naming the newest anchor that still has it.
 */
export function anchorProblems({ ledger, retired, anchors }) {
  const issued = new Set(ledger);
  const retiredSet = new Set(retired);
  const problems = new Map();
  const report = (key, message) => {
    if (!problems.has(key)) problems.set(key, message);
  };
  for (const anchor of anchors) {
    for (const id of anchor.ledger ?? []) {
      if (!issued.has(id)) {
        report(`ledger:${id}`, `${id} was removed from ${PATHS.ledger} (present at ${anchor.label}); the ledger is append-only.`);
      }
    }
    for (const id of anchor.retired ?? []) {
      if (!retiredSet.has(id)) {
        report(`retired:${id}`, `${id} was removed from RETIRED_OPERATION_IDS (present at ${anchor.label}); retirement is permanent.`);
      }
    }
    for (const id of anchor.catalogue ?? []) {
      if (!issued.has(id)) {
        report(`catalogue:${id}`, `${id} is in the catalogue committed at ${anchor.label} but missing from ${PATHS.ledger}.`);
      }
    }
  }
  return [...problems.values()].sort();
}

/**
 * git with the caller's GIT_* variables removed, so `-C root` alone selects the
 * repository. Output is latin1 (one char per byte) so batch sizes slice exactly.
 */
function runGit(root, args, input) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')));
  const result = spawnSync('git', ['-C', root, ...args], {
    encoding: 'latin1',
    env,
    input,
    maxBuffer: 1024 * 1024 * 1024,
  });
  return { status: result.status ?? 1, stdout: typeof result.stdout === 'string' ? result.stdout : '' };
}

/** Read many `<revision>:<path>` blobs in one `git cat-file --batch`; null if git fails. */
function readBlobs(root, specs, git) {
  const blobs = new Map();
  if (specs.length === 0) return blobs;
  const result = git(root, ['cat-file', '--batch'], `${specs.join('\n')}\n`);
  if (result.status !== 0) return null;
  const out = result.stdout;
  let at = 0;
  for (const spec of specs) {
    const end = out.indexOf('\n', at);
    if (end < 0) return null;
    const header = out.slice(at, end);
    at = end + 1;
    if (header === `${spec} missing`) {
      blobs.set(spec, null);
      continue;
    }
    const match = header.match(/^[0-9a-f]{40,64} ([a-z]+) (\d+)$/);
    if (!match) return null;
    const size = Number(match[2]);
    blobs.set(spec, match[1] === 'blob' ? Buffer.from(out.slice(at, at + size), 'latin1').toString('utf8') : null);
    at += size + 1;
  }
  return blobs;
}

function sameDirectory(a, b) {
  try {
    return realpathSync(a) === realpathSync(b);
  } catch {
    return false;
  }
}

function anchorIds(text, parseIds, label, what, notices) {
  if (text === null || text === undefined) return null;
  try {
    const ids = parseIds(text);
    if (Array.isArray(ids) && ids.every((id) => typeof id === 'string')) return ids;
  } catch {
    // fall through to the notice below
  }
  notices.push(`${what} at ${label} is unparseable and cannot serve as an anchor.`);
  return null;
}

/**
 * The ledger's anchors come from git, never from the working tree: HEAD, plus
 * every committed version of the ledger and the retired list reachable from
 * HEAD. Without a git repository at `root` the check fails closed. A shallow
 * clone sees only the commits it fetched; that limit is reported, never silent.
 */
export function readGitAnchors(root, git = runGit) {
  const problems = [];
  const notices = [];
  const unavailable = (reason) => {
    problems.push(`${reason}: the issued-ID ledger cannot be anchored, so the check fails closed.`);
    return { problems, notices, committed: true, anchors: [] };
  };
  const top = git(root, ['rev-parse', '--show-toplevel']);
  if (top.status !== 0 || !sameDirectory(top.stdout.trim(), root)) {
    return unavailable('no git repository at the repository root');
  }
  if (git(root, ['rev-parse', '--verify', '--quiet', 'HEAD^{commit}']).status !== 0) {
    notices.push('no commit exists yet; nothing anchors the issued-ID ledger.');
    return { problems, notices, committed: false, anchors: [] };
  }
  const shallow = git(root, ['rev-parse', '--is-shallow-repository']);
  if (shallow.status !== 0 || shallow.stdout.trim() !== 'false') {
    notices.push('shallow clone: only fetched commits anchor the issued-ID ledger; fetch full history for the complete check.');
  }
  // Every commit that touched the ledger or the retired list is an anchor.
  const log = git(root, ['log', '--full-history', '--format=%H', 'HEAD', '--', PATHS.ledger, PATHS.retired]);
  // Any commit that ever held the catalogue or the ledger forbids --bootstrap.
  const ever = git(root, ['log', '-1', '--full-history', '--format=%H', 'HEAD', '--', PATHS.output, PATHS.ledger]);
  if (log.status !== 0 || ever.status !== 0) return unavailable('git log failed');
  const commits = log.stdout.split('\n').filter((line) => /^[0-9a-f]{40,64}$/.test(line));
  const revisions = [['HEAD', 'HEAD'], ...commits.map((sha) => [sha.slice(0, 12), sha])];
  const specs = revisions.flatMap(([, revision]) => [
    `${revision}:${PATHS.ledger}`,
    `${revision}:${PATHS.retired}`,
  ]);
  specs.push(`HEAD:${PATHS.output}`);
  const blobs = readBlobs(root, specs, git);
  if (blobs === null) return unavailable('git cat-file failed');
  const ledgerIds = (text) => JSON.parse(text).ids;
  const retiredIds = (text) => {
    const parsed = parseRetiredIds(text);
    if (parsed.problems.length > 0) throw new Error('unparseable retired list');
    return parsed.ids;
  };
  const anchors = revisions.map(([label, revision]) => ({
    label,
    ledger: anchorIds(blobs.get(`${revision}:${PATHS.ledger}`), ledgerIds, label, PATHS.ledger, notices),
    retired: anchorIds(blobs.get(`${revision}:${PATHS.retired}`), retiredIds, label, PATHS.retired, notices),
    catalogue:
      revision === 'HEAD'
        ? anchorIds(blobs.get(`HEAD:${PATHS.output}`), catalogueIdsFromModule, label, PATHS.output, notices)
        : null,
  }));
  if (blobs.get(`HEAD:${PATHS.output}`) !== null && blobs.get(`HEAD:${PATHS.ledger}`) === null) {
    problems.push(`HEAD commits ${PATHS.output} without ${PATHS.ledger}; the issued-ID ledger may never be removed.`);
  }
  return { problems, notices, committed: ever.stdout.trim().length > 0, anchors };
}

export function parseRetiredIds(text) {
  const file = parse(PATHS.retired, text);
  let ids;
  const problems = [];
  const visit = (node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === 'RETIRED_OPERATION_IDS') {
      if (!node.initializer || !ts.isArrayLiteralExpression(node.initializer)) {
        problems.push(`${PATHS.retired}: RETIRED_OPERATION_IDS must be an array literal.`);
        return;
      }
      ids = node.initializer.elements.map(stringValue);
      if (ids.some((id) => id === undefined)) {
        problems.push(`${PATHS.retired}: RETIRED_OPERATION_IDS may contain only string literals.`);
        ids = [];
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  if (ids === undefined && problems.length === 0) problems.push(`${PATHS.retired}: RETIRED_OPERATION_IDS was not found.`);
  return { ids: ids ?? [], problems };
}

export function floorProblems({ controllers, http, edge, schedules, queue, startupFiles, processors }) {
  const problems = [];
  const floors = [
    ['controller classes', controllers, MIN_CONTROLLERS],
    ['HTTP route handlers', http, MIN_HTTP_OPERATIONS],
    ['Edge entrypoints', edge, MIN_EDGE_ENTRYPOINTS],
    ['Vercel crons', schedules, MIN_SCHEDULES],
    ['queue job types', queue, MIN_QUEUE_JOBS],
    ['startup hook files', startupFiles, MIN_STARTUP_HOOK_FILES],
    ['queue processors', processors, MIN_QUEUE_PROCESSORS],
  ];
  for (const [label, count, floor] of floors) {
    if (!(count >= floor)) problems.push(`scanned only ${count} ${label} (expected >= ${floor}); an empty walk is not a pass.`);
  }
  return problems;
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

const MODULE_HEADER = [
  '// GENERATED by `node scripts/release-authority/operation-catalogue.mjs --write`.',
  '// Do not edit by hand: gate [61] regenerates this file and requires byte',
  '// equality. INV-AUTHZ-031: every executable entry point has exactly one entry;',
  '// a handler absent here is refused in a release-restricted runtime, and every',
  '// entry is DISABLED unless a verified, signed, owner-approved profile enables',
  '// its reviewed classification.',
].join('\n');

export function renderCatalogueModule(catalogue) {
  const { entries, ...header } = catalogue;
  const lines = entries.map((entry) => JSON.stringify(entry));
  const body = `${JSON.stringify(header).slice(0, -1)},"entries":[\n${lines.join(',\n')}\n]}`;
  if (body.includes('`') || body.includes('${') || body.includes('\\')) {
    throw new Error('catalogue content would break the String.raw template literal');
  }
  return `${MODULE_HEADER}\nexport const OPERATION_CATALOGUE_SOURCE = String.raw\`${body}\`;\n`;
}

export function catalogueIdsFromModule(moduleText) {
  const match = moduleText.match(/String\.raw`([\s\S]*)`;\n$/);
  if (!match) throw new Error('not a rendered operation catalogue module');
  return JSON.parse(match[1]).entries.map((entry) => entry.id);
}

// ---------------------------------------------------------------------------
// Repository I/O
// ---------------------------------------------------------------------------

function read(root, path) {
  return readFileSync(join(root, path), 'utf8');
}

/** Walk one directory under `root`. Callers check each walk against its own floor. */
function walkTypeScript(root, directoryPath) {
  const files = [];
  const pending = [join(root, directoryPath)];
  while (pending.length > 0) {
    const directory = pending.pop();
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const absolute = join(directory, entry.name);
      if (entry.isDirectory()) pending.push(absolute);
      else if (entry.isFile() && entry.name.endsWith('.ts') && !entry.name.endsWith('.spec.ts') && !entry.name.endsWith('.d.ts')) {
        files.push(relative(root, absolute));
      }
    }
  }
  return files.sort();
}

export function buildFromRepository(root = REPO_ROOT) {
  const problems = [];
  const backendFiles = walkTypeScript(root, PATHS.backendSrc);
  if (backendFiles.length === 0) problems.push(`${PATHS.backendSrc}: no TypeScript sources were found.`);
  const controllerSources = {};
  const hookSources = {};
  const compositeSources = {};
  for (const path of backendFiles) {
    const text = read(root, path);
    if (text.includes('@Controller(') || text.includes('Controller as ')) controllerSources[path] = text;
    if (text.includes('onModuleInit') || text.includes('onApplicationBootstrap')) hookSources[path] = text;
    if (text.includes('applyDecorators')) compositeSources[path] = text;
  }
  const http = httpOperationsFromSources(controllerSources);

  const edgeNames = [];
  for (const entry of readdirSync(join(root, PATHS.edgeRoot), { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name === '_shared') continue;
    if (existsSync(join(root, PATHS.edgeRoot, entry.name, 'index.ts'))) edgeNames.push(entry.name);
    else problems.push(`${PATHS.edgeRoot}/${entry.name} has no index.ts entrypoint to catalogue.`);
  }
  const edge = edgeOperations(edgeNames);

  const schedules = scheduleOperations(JSON.parse(read(root, PATHS.vercel)));
  const processorSources = {};
  for (const entry of readdirSync(join(root, PATHS.queueProcessors), { withFileTypes: true })) {
    if (entry.isFile() && entry.name.endsWith('.processor.ts')) {
      const path = `${PATHS.queueProcessors}/${entry.name}`;
      processorSources[path] = read(root, path);
    }
  }
  const queue = queueOperations({
    constants: read(root, PATHS.queueConstants),
    drain: read(root, PATHS.queueDrain),
    processors: processorSources,
  });
  const startup = startupOperations(hookSources);
  const retired = parseRetiredIds(read(root, PATHS.retired));
  const assembled = assembleCatalogue({ http, edge, schedules, queue, startup, retired: retired.ids });

  problems.push(
    ...http.problems,
    ...edge.problems,
    ...schedules.problems,
    ...queue.problems,
    ...startup.problems,
    ...retired.problems,
    ...assembled.problems,
    ...compositeDecoratorProblems(compositeSources),
    ...globalPrefixProblems(read(root, PATHS.appSetup)),
    ...openApiProblems(assembled.catalogue, JSON.parse(read(root, PATHS.openapi))),
    ...floorProblems({
      controllers: http.controllers,
      http: assembled.catalogue.counts.http,
      edge: assembled.catalogue.counts.edge,
      schedules: assembled.catalogue.counts.schedule,
      queue: assembled.catalogue.counts.queue,
      startupFiles: startup.files,
      processors: queue.processors,
    }),
  );
  return { catalogue: assembled.catalogue, problems };
}

function firstDifference(tracked, generated) {
  const a = tracked.split('\n');
  const b = generated.split('\n');
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    if (a[index] !== b[index]) {
      return `first difference at line ${index + 1}:\n  committed: ${(a[index] ?? '<end>').slice(0, 160)}\n  generated: ${(b[index] ?? '<end>').slice(0, 160)}`;
    }
  }
  return 'byte lengths differ';
}

function selftest() {
  const sources = {
    'backend/src/a.controller.ts': `import { Controller, Get, UseGuards } from '@nestjs/common';
@Controller('a') @UseGuards(SupabaseGuard) export class AController { @Get() list() {} }`,
  };
  const healthy = httpOperationsFromSources(sources);
  assert.deepEqual(healthy.problems, []);
  assert.equal(healthy.operations[0].id, 'http.AController.list');
  const anchorAt = (patch) => [{ label: 'HEAD', ledger: null, retired: null, catalogue: null, ...patch }];
  const noGit = () => ({ status: 128, stdout: '' });
  const mutations = [
    () => httpOperationsFromSources({ 'x.ts': "import { Controller, Get } from '@nestjs/common';\n@Controller(P) export class X { @Get() a() {} }" }).problems,
    () => httpOperationsFromSources({ 'x.ts': "import { Controller, Sse } from '@nestjs/common';\n@Controller('x') export class X { @Sse() a() {} }" }).problems,
    () => assembleCatalogue({ http: { operations: [...healthy.operations, ...healthy.operations] }, edge: { operations: [] }, schedules: { operations: [] }, queue: { operations: [] }, startup: { operations: [] }, retired: [], queueDispatchRoute: 'http.AController.list' }).problems,
    () => assembleCatalogue({ http: healthy, edge: { operations: [] }, schedules: scheduleOperations({ crons: [{ path: '/api/v1/a', schedule: '* * * * *' }] }), queue: { operations: [] }, startup: { operations: [] }, retired: [], queueDispatchRoute: 'http.AController.list' }).problems,
    () => assembleCatalogue({ http: healthy, edge: { operations: [] }, schedules: { operations: [] }, queue: { operations: [] }, startup: { operations: [] }, retired: ['http.AController.list'], queueDispatchRoute: 'http.AController.list' }).problems,
    () => ledgerProblems({ ledger: ['http.Gone.x'], fresh: [], retired: [] }),
    () => ledgerProblems({ ledger: [], fresh: ['http.New.x'], retired: [] }),
    () => ledgerProblems({ ledger: [], fresh: [], retired: ['http.Never.x'] }),
    () => anchorProblems({ ledger: [], retired: [], anchors: anchorAt({ ledger: ['http.Gone.x'] }) }),
    () => anchorProblems({ ledger: ['http.A.b'], retired: [], anchors: anchorAt({ retired: ['http.A.b'] }) }),
    () => anchorProblems({ ledger: [], retired: [], anchors: anchorAt({ catalogue: ['http.A.b'] }) }),
    () => parseLedger('{"schema":"x","ids":[]}').problems,
    () => readGitAnchors(REPO_ROOT, noGit).problems,
    () => startupOperations({ 'n.ts': 'export class N { onModuleInit() {} }' }, {}).problems,
    () => globalPrefixProblems(''),
    () => floorProblems({ controllers: 0, http: 0, edge: 0, schedules: 0, queue: 0, startupFiles: 0, processors: 0 }),
  ];
  for (const [index, mutation] of mutations.entries()) {
    assert.ok(mutation().length > 0, `hostile mutation ${index} was not detected`);
  }
  console.log(`PASS: operation catalogue selftest (${mutations.length} hostile mutations detected)`);
}

/**
 * The gate. --check and --write both reconcile the append-only ledger with
 * the fresh catalogue, the retired list and the git anchors; --write appends
 * newly issued identifiers and rewrites the generated module. --bootstrap
 * (with --write) creates the first catalogue and ledger, and only when neither
 * exists in the working tree or in any commit reachable from HEAD.
 */
export function main(argv, { root = REPO_ROOT, git = runGit } = {}) {
  if (argv.includes('--selftest')) {
    selftest();
    return 0;
  }
  const write = argv.includes('--write');
  const bootstrap = argv.includes('--bootstrap');
  const { catalogue, problems } = buildFromRepository(root);
  const outputPath = join(root, PATHS.output);
  const ledgerPath = join(root, PATHS.ledger);
  const previous = existsSync(outputPath) ? readFileSync(outputPath, 'utf8') : null;
  const ledgerText = existsSync(ledgerPath) ? readFileSync(ledgerPath, 'utf8') : null;
  const anchored = readGitAnchors(root, git);
  problems.push(...anchored.problems);
  const fresh = catalogue.entries.map((entry) => entry.id);
  let ledger = null;
  if (bootstrap) {
    if (!write) problems.push('--bootstrap is valid only with --write.');
    if (previous !== null || ledgerText !== null || anchored.committed) {
      problems.push(`--bootstrap is refused: ${PATHS.output} or ${PATHS.ledger} already exists in the working tree or in a commit reachable from HEAD. Identifiers are immutable, so the ledger is never regenerated.`);
    } else {
      ledger = fresh;
    }
  } else if (ledgerText === null) {
    problems.push(`${PATHS.ledger} is missing. It is append-only and is never regenerated; restore it from history.`);
  } else {
    const parsed = parseLedger(ledgerText);
    problems.push(...parsed.problems);
    if (parsed.problems.length === 0) {
      if (!write && !parsed.canonical) {
        problems.push(`${PATHS.ledger} is not sorted, unique and canonically formatted; run --write.`);
      }
      ledger = write ? sortedUnique([...parsed.ids, ...fresh]) : parsed.ids;
    }
  }
  if (ledger !== null) {
    problems.push(...ledgerProblems({ ledger, fresh, retired: catalogue.retired }));
    problems.push(...anchorProblems({ ledger, retired: catalogue.retired, anchors: anchored.anchors }));
  }
  for (const notice of anchored.notices) console.log(`NOTICE: ${notice}`);
  if (problems.length > 0) {
    for (const problem of problems) console.error(`FAIL: ${problem}`);
    return 1;
  }
  const rendered = renderCatalogueModule(catalogue);
  if (write) {
    writeFileSync(outputPath, rendered);
    writeFileSync(ledgerPath, renderLedger(ledger));
    console.log(`WROTE ${PATHS.output} and ${PATHS.ledger}: ${JSON.stringify(catalogue.counts)}; ${ledger.length} issued identifiers.`);
    return 0;
  }
  if (previous !== rendered) {
    const stale = previous === null ? 'missing' : firstDifference(previous, rendered);
    console.error(`FAIL: ${PATHS.output} is stale (${stale}). Run: node scripts/release-authority/operation-catalogue.mjs --write`);
    return 1;
  }
  console.log(
    `PASS: operation catalogue is total and fresh ${JSON.stringify(catalogue.counts)}; every entry defaults to DISABLED. ` +
      `${ledger.length} issued identifiers reconcile with the catalogue, ${catalogue.retired.length} retired, ` +
      `and ${anchored.anchors.length} git anchor(s).`,
  );
  return 0;
}

if (import.meta.url === `file://${process.argv[1]}`) process.exit(main(process.argv.slice(2)));
