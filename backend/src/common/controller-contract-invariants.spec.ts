import { readdirSync, readFileSync } from 'fs';
import { dirname, join, relative, resolve } from 'path';
import ts = require('typescript');
import {
  decideAtBoundary,
  evaluateJourneyPackage,
  evaluateProfileMatrix,
  evaluateTokenChange,
} from './graph-ux-journeys-policy-helper';
import {
  UX41_CREDENTIAL_CANARY,
  ux41CleanTokenChange,
  ux41CompleteMatrix,
  ux41CompletePackage,
} from './ux-journeys/ux-journeys-anchors.spec-helper';
import { buildApiAuthorityInventory } from './api-inventory/api-authority-inventory.builder';
import { detectApiAuthorityHandlerContractViolations } from './api-inventory/api-authority-handler-conformance.helper';
import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { WORKFLOW_TRANSITION_KEY } from './decorators/workflow-transition.decorator';
import {
  evaluateWorkflowOutcomeAdmission,
  projectWorkflowClientModel,
  workflowDeclarationForEntry,
} from './graph-workflow-contract-policy-helper';
import { WORKFLOW_APPROVED_ATOMIC_ROWS } from './workflow-contract/workflow-contract.approved-rows';
import { buildWorkflowTransitionContract } from './workflow-contract/workflow-contract.builder';
import {
  checkWorkflowAcceptanceCoverage,
  findWorkflowBindingOrphans,
  workflowContractWithout,
  type WorkflowHandlerBinding,
} from './workflow-contract/workflow-contract.derive';
import { PUBLISHED_WORKFLOW_CONTRACT as CONTRACT } from './workflow-contract/workflow-contract.registry';

const SRC_ROOT = resolve(__dirname, '..');
const BACKEND_ROOT = dirname(SRC_ROOT);
const HTTP_DECORATORS = new Set([
  'Get',
  'Post',
  'Put',
  'Patch',
  'Delete',
  'Options',
  'Head',
  'All',
]);

type HttpVerb =
  'Get' | 'Post' | 'Put' | 'Patch' | 'Delete' | 'Options' | 'Head' | 'All';

interface RouteDefinition {
  verb: HttpVerb;
  relativePath: string;
  location: string;
  /** Handler-level @ApiTags values, resolved through the type checker. */
  handlerTags: string[];
  /** Every decorator name on the handler, resolved through its symbol. */
  handlerDecorators: string[];
}

interface ControllerDefinition {
  declaration: ts.ClassDeclaration;
  prefix: string;
  /** Controller-level @ApiTags values, resolved through the type checker. */
  tags: string[];
  routes: RouteDefinition[];
}

/** A route as Nest registers it: resolved full path plus its decorations. */
interface RegisteredRoute extends RouteDefinition {
  fullPath: string;
  moduleName: string;
  controllerTags: string[];
}

interface ModuleDefinition {
  declaration: ts.ClassDeclaration;
  imports: ts.ClassDeclaration[];
  controllers: ts.ClassDeclaration[];
}

interface ScanResult {
  controllerFileCount: number;
  controllerCount: number;
  routeCount: number;
  queryMethodCount: number;
  reachableModuleCount: number;
  registeredRouteCount: number;
  unsupportedShapes: string[];
  mixedQueryBindings: string[];
  routeOrderCollisions: string[];
  registeredRoutes: RegisteredRoute[];
}

/** In-memory source scanned instead of the backend tree (positive controls). */
interface VirtualSource {
  fileName: string;
  text: string;
}

function sourceFilesUnder(directory: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const target = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...sourceFilesUnder(target));
    else if (
      target.endsWith('.ts') &&
      !target.endsWith('.d.ts') &&
      !target.endsWith('.spec.ts')
    ) {
      files.push(target);
    }
  }
  return files;
}

function decoratorsOf(node: ts.Node): readonly ts.Decorator[] {
  return ts.canHaveDecorators(node) ? (ts.getDecorators(node) ?? []) : [];
}

function decoratorCall(decorator: ts.Decorator): ts.CallExpression | undefined {
  return ts.isCallExpression(decorator.expression)
    ? decorator.expression
    : undefined;
}

function aliasedSymbol(
  checker: ts.TypeChecker,
  node: ts.Node,
): ts.Symbol | undefined {
  let symbol = checker.getSymbolAtLocation(node);
  if (symbol && symbol.flags & ts.SymbolFlags.Alias) {
    symbol = checker.getAliasedSymbol(symbol);
  }
  return symbol;
}

function calledSymbolName(
  checker: ts.TypeChecker,
  call: ts.CallExpression,
): string | undefined {
  const callee = ts.isPropertyAccessExpression(call.expression)
    ? call.expression.name
    : call.expression;
  if (!ts.isIdentifier(callee)) return undefined;
  return aliasedSymbol(checker, callee)?.getName() ?? callee.text;
}

function callNamed(
  checker: ts.TypeChecker,
  node: ts.Node,
  name: string,
): ts.CallExpression | undefined {
  for (const decorator of decoratorsOf(node)) {
    const call = decoratorCall(decorator);
    if (call && calledSymbolName(checker, call) === name) return call;
  }
  return undefined;
}

function staticString(
  checker: ts.TypeChecker,
  expression: ts.Expression,
): string | undefined {
  if (
    ts.isStringLiteralLike(expression) ||
    ts.isNoSubstitutionTemplateLiteral(expression)
  ) {
    return expression.text;
  }
  const type = checker.getTypeAtLocation(expression);
  return type.isStringLiteral() ? type.value : undefined;
}

function locationOf(source: ts.SourceFile, node: ts.Node): string {
  const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line;
  return `${relative(BACKEND_ROOT, source.fileName)}:${line + 1}`;
}

function propertyNamed(
  object: ts.ObjectLiteralExpression,
  name: string,
): ts.PropertyAssignment | undefined {
  return object.properties.find(
    (property): property is ts.PropertyAssignment => {
      if (!ts.isPropertyAssignment(property)) return false;
      return (
        (ts.isIdentifier(property.name) ||
          ts.isStringLiteralLike(property.name)) &&
        property.name.text === name
      );
    },
  );
}

function classDeclarationFor(
  checker: ts.TypeChecker,
  expression: ts.Expression,
  visited = new Set<ts.Node>(),
): ts.ClassDeclaration | undefined {
  if (visited.has(expression)) return undefined;
  visited.add(expression);
  let candidate = expression;
  if (
    ts.isCallExpression(candidate) &&
    ts.isPropertyAccessExpression(candidate.expression)
  ) {
    // Dynamic module factories (for example QueueModule.forRoot()) retain the
    // static module's controllers and imports.
    candidate = candidate.expression.expression;
  } else if (ts.isCallExpression(candidate)) {
    const called = calledSymbolName(checker, candidate);
    const callback = candidate.arguments[0];
    if (
      called === 'forwardRef' &&
      callback &&
      (ts.isArrowFunction(callback) || ts.isFunctionExpression(callback)) &&
      ts.isExpression(callback.body)
    ) {
      candidate = callback.body;
    }
  }

  while (ts.isParenthesizedExpression(candidate)) {
    candidate = candidate.expression;
  }
  if (!ts.isIdentifier(candidate)) return undefined;
  const declarations = aliasedSymbol(checker, candidate)?.declarations ?? [];
  const classDeclaration = declarations.find(ts.isClassDeclaration);
  if (classDeclaration) return classDeclaration;
  const variable = declarations.find(ts.isVariableDeclaration);
  return variable?.initializer
    ? classDeclarationFor(checker, variable.initializer, visited)
    : undefined;
}

/**
 * Classes contributed by a spread entry (`...routes`). The spread must reach an
 * array literal through identifiers and conditional expressions, for example a
 * switch-gated route list. Every branch is inspected, so a member that cannot
 * be resolved yields undefined and fails closed.
 */
function spreadClassesFor(
  checker: ts.TypeChecker,
  expression: ts.Expression,
  visited = new Set<ts.Node>(),
): Array<ts.ClassDeclaration | undefined> | undefined {
  if (visited.has(expression)) return undefined;
  visited.add(expression);
  let candidate = expression;
  while (ts.isParenthesizedExpression(candidate)) {
    candidate = candidate.expression;
  }
  if (ts.isArrayLiteralExpression(candidate)) {
    const classes: Array<ts.ClassDeclaration | undefined> = [];
    for (const item of candidate.elements) {
      if (!ts.isSpreadElement(item)) {
        classes.push(classDeclarationFor(checker, item));
        continue;
      }
      const nested = spreadClassesFor(checker, item.expression, visited);
      if (!nested) return undefined;
      classes.push(...nested);
    }
    return classes;
  }
  if (ts.isConditionalExpression(candidate)) {
    const whenTrue = spreadClassesFor(checker, candidate.whenTrue, visited);
    const whenFalse = spreadClassesFor(checker, candidate.whenFalse, visited);
    return whenTrue && whenFalse ? [...whenTrue, ...whenFalse] : undefined;
  }
  if (!ts.isIdentifier(candidate)) return undefined;
  const declarations = aliasedSymbol(checker, candidate)?.declarations ?? [];
  const variable = declarations.find(ts.isVariableDeclaration);
  return variable?.initializer
    ? spreadClassesFor(checker, variable.initializer, visited)
    : undefined;
}

function isResolvedClass(
  declaration: ts.ClassDeclaration | undefined,
): declaration is ts.ClassDeclaration {
  return declaration !== undefined;
}

function isStringLike(type: ts.Type): boolean {
  if (type.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown)) return false;
  if (type.isUnion()) return type.types.some(isStringLike);
  const base = type.isLiteral() ? type.regularType : type;
  return Boolean(base.flags & ts.TypeFlags.StringLike);
}

function joinedRoute(prefix: string, route: string): string {
  const combined = `/${[prefix, route].filter(Boolean).join('/')}`
    .replace(/\/+/g, '/')
    .replace(/\/$/, '');
  return combined || '/';
}

function pathSegments(route: string): string[] {
  return route.split('/').filter(Boolean);
}

function isDynamicSegment(segment: string): boolean {
  return segment.startsWith(':') || segment.startsWith('*');
}

function dynamicRouteShadowsLiteral(
  registeredFirst: string,
  registeredLater: string,
): boolean {
  const first = pathSegments(registeredFirst);
  const later = pathSegments(registeredLater);
  if (first.length !== later.length) return false;

  let capturesLiteral = false;
  for (let index = 0; index < first.length; index += 1) {
    if (isDynamicSegment(first[index])) {
      if (!isDynamicSegment(later[index])) capturesLiteral = true;
      continue;
    }
    if (first[index] !== later[index]) return false;
  }
  return capturesLiteral;
}

function verbsOverlap(first: HttpVerb, later: HttpVerb): boolean {
  return first === 'All' || later === 'All' || first === later;
}

function scanControllerContracts(virtual?: VirtualSource): ScanResult {
  const rootFiles = virtual ? [virtual.fileName] : sourceFilesUnder(SRC_ROOT);
  const configPath = join(BACKEND_ROOT, 'tsconfig.json');
  const config = ts.parseJsonConfigFileContent(
    ts.readConfigFile(configPath, (file) => readFileSync(file, 'utf8')).config,
    ts.sys,
    BACKEND_ROOT,
  );
  const host = ts.createCompilerHost(config.options);
  if (virtual) {
    const fixture = virtual;
    // The fixture never exists on disk, so it is neither scanned as a real
    // controller nor compiled into the backend build.
    const getSourceFile = host.getSourceFile.bind(host);
    const fileExists = host.fileExists.bind(host);
    const readFile = host.readFile.bind(host);
    host.getSourceFile = (fileName, languageVersion, ...rest) =>
      fileName === fixture.fileName
        ? ts.createSourceFile(fileName, fixture.text, languageVersion, true)
        : getSourceFile(fileName, languageVersion, ...rest);
    host.fileExists = (fileName) =>
      fileName === fixture.fileName || fileExists(fileName);
    host.readFile = (fileName) =>
      fileName === fixture.fileName ? fixture.text : readFile(fileName);
  }
  const program = ts.createProgram(rootFiles, config.options, host);
  const checker = program.getTypeChecker();
  const localSources = rootFiles
    .map((file) => program.getSourceFile(file))
    .filter((source): source is ts.SourceFile => source !== undefined);

  const controllers = new Map<ts.ClassDeclaration, ControllerDefinition>();
  const modules = new Map<ts.ClassDeclaration, ModuleDefinition>();
  const unsupportedShapes: string[] = [];
  const mixedQueryBindings: string[] = [];
  let routeCount = 0;
  let queryMethodCount = 0;

  for (const source of localSources) {
    for (const statement of source.statements) {
      if (!ts.isClassDeclaration(statement) || !statement.name) continue;
      const controllerCall = callNamed(checker, statement, 'Controller');
      if (!controllerCall) continue;

      const prefixExpression = controllerCall.arguments[0];
      const prefix = prefixExpression
        ? staticString(checker, prefixExpression)
        : '';
      if (prefix === undefined) {
        unsupportedShapes.push(
          `${locationOf(source, prefixExpression)} controller path is not a compile-time string`,
        );
        continue;
      }

      const tags = apiTagsOf(checker, source, statement, unsupportedShapes);
      const routes: RouteDefinition[] = [];
      for (const member of statement.members) {
        if (!ts.isMethodDeclaration(member) || !member.name) continue;

        let hasWholeQuery = false;
        let hasKeyedQuery = false;
        for (const parameter of member.parameters) {
          for (const decorator of decoratorsOf(parameter)) {
            const call = decoratorCall(decorator);
            if (!call || calledSymbolName(checker, call) !== 'Query') continue;
            if (!call.arguments.length) {
              hasWholeQuery = true;
              continue;
            }
            const firstArgumentType = checker.getTypeAtLocation(
              call.arguments[0],
            );
            if (
              firstArgumentType.flags &
              (ts.TypeFlags.Any | ts.TypeFlags.Unknown)
            ) {
              unsupportedShapes.push(
                `${locationOf(source, call.arguments[0])} @Query key/pipe type cannot be resolved`,
              );
            } else if (isStringLike(firstArgumentType)) {
              hasKeyedQuery = true;
            } else {
              // @Query(pipe) binds the whole object; the first argument is a
              // PipeTransform rather than a property key.
              hasWholeQuery = true;
            }
          }
        }
        if (hasWholeQuery || hasKeyedQuery) queryMethodCount += 1;
        if (hasWholeQuery && hasKeyedQuery) {
          mixedQueryBindings.push(
            `${locationOf(source, member)} ${statement.name.text}.${member.name.getText(source)}`,
          );
        }

        for (const decorator of decoratorsOf(member)) {
          const call = decoratorCall(decorator);
          const name = call && calledSymbolName(checker, call);
          if (!call || !name || !HTTP_DECORATORS.has(name)) continue;
          const pathExpression = call.arguments[0];
          const relativePath = pathExpression
            ? staticString(checker, pathExpression)
            : '';
          if (relativePath === undefined) {
            unsupportedShapes.push(
              `${locationOf(source, pathExpression)} route path is not a compile-time string`,
            );
            continue;
          }
          routes.push({
            verb: name as HttpVerb,
            relativePath,
            location: `${locationOf(source, member)} ${statement.name.text}.${member.name.getText(source)}`,
            handlerTags: apiTagsOf(checker, source, member, unsupportedShapes),
            handlerDecorators: decoratorNamesOf(checker, member),
          });
          routeCount += 1;
        }
      }
      controllers.set(statement, {
        declaration: statement,
        prefix,
        tags,
        routes,
      });
    }
  }

  // Resolve module metadata after every controller is indexed, so imported
  // controllers are matched through TypeScript symbols rather than class names.
  for (const source of localSources) {
    for (const statement of source.statements) {
      if (!ts.isClassDeclaration(statement) || !statement.name) continue;
      const moduleCall = callNamed(checker, statement, 'Module');
      if (!moduleCall) continue;
      const metadata = moduleCall.arguments[0];
      if (!metadata || !ts.isObjectLiteralExpression(metadata)) {
        unsupportedShapes.push(
          `${locationOf(source, statement)} @Module metadata is not an object literal`,
        );
        continue;
      }

      const resolvedImports: ts.ClassDeclaration[] = [];
      const importsProperty = propertyNamed(metadata, 'imports');
      if (importsProperty) {
        if (!ts.isArrayLiteralExpression(importsProperty.initializer)) {
          unsupportedShapes.push(
            `${locationOf(source, importsProperty)} module imports are not an array literal`,
          );
        } else {
          for (const element of importsProperty.initializer.elements) {
            const resolvedClass = classDeclarationFor(checker, element);
            if (!resolvedClass) {
              unsupportedShapes.push(
                `${locationOf(source, element)} module import cannot be resolved`,
              );
            } else {
              resolvedImports.push(resolvedClass);
            }
          }
        }
      }

      const resolvedControllers: ts.ClassDeclaration[] = [];
      const controllersProperty = propertyNamed(metadata, 'controllers');
      if (controllersProperty) {
        if (!ts.isArrayLiteralExpression(controllersProperty.initializer)) {
          unsupportedShapes.push(
            `${locationOf(source, controllersProperty)} module controllers are not an array literal`,
          );
        } else {
          for (const element of controllersProperty.initializer.elements) {
            const entries = ts.isSpreadElement(element)
              ? spreadClassesFor(checker, element.expression)
              : [classDeclarationFor(checker, element)];
            const resolvedClasses = (entries ?? []).filter(isResolvedClass);
            if (
              !entries ||
              resolvedClasses.length !== entries.length ||
              resolvedClasses.some(
                (declaration) => !controllers.has(declaration),
              )
            ) {
              unsupportedShapes.push(
                `${locationOf(source, element)} registered controller cannot be resolved`,
              );
            } else {
              resolvedControllers.push(...resolvedClasses);
            }
          }
        }
      }

      modules.set(statement, {
        declaration: statement,
        imports: resolvedImports,
        controllers: resolvedControllers,
      });
    }
  }

  const appModule = [...modules.keys()].find(
    (declaration) => declaration.name?.text === 'AppModule',
  );
  if (!appModule) unsupportedShapes.push('AppModule could not be resolved');

  // Nest inserts a module before recursively scanning its imports, then walks
  // ModulesContainer insertion order when registering routes. Mirror that
  // effective order, de-duplicating imports exactly once.
  const reachableModules: ts.ClassDeclaration[] = [];
  const seenModules = new Set<ts.ClassDeclaration>();
  const visitModule = (declaration: ts.ClassDeclaration): void => {
    if (seenModules.has(declaration)) return;
    seenModules.add(declaration);
    reachableModules.push(declaration);
    for (const imported of modules.get(declaration)?.imports ?? []) {
      if (modules.has(imported)) visitModule(imported);
    }
  };
  if (appModule) visitModule(appModule);

  const registeredRoutes: RegisteredRoute[] = [];
  for (const moduleDeclaration of reachableModules) {
    const module = modules.get(moduleDeclaration);
    if (!module) continue;
    for (const controllerDeclaration of module.controllers) {
      const controller = controllers.get(controllerDeclaration);
      if (!controller) continue;
      for (const route of controller.routes) {
        registeredRoutes.push({
          ...route,
          fullPath: joinedRoute(controller.prefix, route.relativePath),
          moduleName: moduleDeclaration.name?.text ?? '<anonymous module>',
          controllerTags: controller.tags,
        });
      }
    }
  }

  const routeOrderCollisions: string[] = [];
  for (let first = 0; first < registeredRoutes.length; first += 1) {
    for (let later = first + 1; later < registeredRoutes.length; later += 1) {
      const dynamic = registeredRoutes[first];
      const literal = registeredRoutes[later];
      if (
        verbsOverlap(dynamic.verb, literal.verb) &&
        dynamicRouteShadowsLiteral(dynamic.fullPath, literal.fullPath)
      ) {
        routeOrderCollisions.push(
          `${dynamic.verb.toUpperCase()} ${dynamic.fullPath} (${dynamic.moduleName}; ${dynamic.location}) shadows later ${literal.fullPath} (${literal.moduleName}; ${literal.location})`,
        );
      }
    }
  }

  return {
    controllerFileCount: new Set(
      [...controllers.keys()].map(
        (declaration) => declaration.getSourceFile().fileName,
      ),
    ).size,
    controllerCount: controllers.size,
    routeCount,
    queryMethodCount,
    reachableModuleCount: reachableModules.length,
    registeredRouteCount: registeredRoutes.length,
    unsupportedShapes,
    mixedQueryBindings,
    routeOrderCollisions,
    registeredRoutes,
  };
}

/**
 * @ApiTags values on a class or handler. A tag that is not a compile-time
 * string fails closed as an unsupported shape (FR-013 needs resolved tags).
 */
function apiTagsOf(
  checker: ts.TypeChecker,
  source: ts.SourceFile,
  node: ts.Node,
  unsupportedShapes: string[],
): string[] {
  const call = callNamed(checker, node, 'ApiTags');
  if (!call) return [];
  const tags: string[] = [];
  for (const argument of call.arguments) {
    const tag = staticString(checker, argument);
    if (tag === undefined) {
      unsupportedShapes.push(
        `${locationOf(source, argument)} @ApiTags value is not a compile-time string`,
      );
    } else {
      tags.push(tag);
    }
  }
  return tags;
}

function decoratorNamesOf(checker: ts.TypeChecker, node: ts.Node): string[] {
  return decoratorsOf(node).flatMap((decorator) => {
    const call = decoratorCall(decorator);
    if (call) return [calledSymbolName(checker, call) ?? ''];
    const expression = decorator.expression;
    return ts.isIdentifier(expression)
      ? [aliasedSymbol(checker, expression)?.getName() ?? expression.text]
      : [];
  });
}

/**
 * Feature 97 FR-013 closed rule: the denylist an unapproved pilot outcome
 * measurement route would carry. Working names until the D1 semantic review
 * (O-97-2); widening or narrowing it is a reviewed spec change.
 */
const OUTCOME_MEASUREMENT_MARKERS = [
  'pilot-outcome',
  'outcome-measurement',
  'efficacy',
] as const;

/** `PilotOutcome`, `pilot_outcome` and `Pilot Outcome` all become `pilot-outcome`. */
function markerToken(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/[\s_]+/g, '-')
    .toLowerCase();
}

/**
 * Applies the closed rule to resolved registrations only: a path segment, a
 * controller tag, a handler tag or a handler decorator name equal to a
 * marker. Never a substring match over file text (INV-VERIFY-024).
 */
function outcomeMeasurementRoutes(routes: RegisteredRoute[]): string[] {
  const markers = new Set<string>(OUTCOME_MEASUREMENT_MARKERS);
  return routes
    .filter((route) =>
      [
        ...pathSegments(route.fullPath),
        ...route.controllerTags,
        ...route.handlerTags,
        ...route.handlerDecorators,
      ].some((token) => markers.has(markerToken(token))),
    )
    .map(
      (route) =>
        `${route.verb.toUpperCase()} ${route.fullPath} (${route.moduleName}; ${route.location})`,
    );
}

/** Positive control for FR-013: exactly one route carries one marker. */
const OUTCOME_FIXTURE: VirtualSource = {
  fileName: join(SRC_ROOT, 'canonical-controls-route-fixture.virtual.ts'),
  text: [
    "import { Controller, Get, Module } from '@nestjs/common';",
    "import { ApiTags } from '@nestjs/swagger';",
    "@ApiTags('Fixture')",
    "@Controller('fixture')",
    'export class CanonicalControlsFixtureController {',
    "  @Get('pilot-outcome/summary')",
    '  summary(): string {',
    "    return 'fixture';",
    '  }',
    "  @Get('attendance/sessions')",
    '  sessions(): string {',
    "    return 'fixture';",
    '  }',
    '}',
    '@Module({ controllers: [CanonicalControlsFixtureController] })',
    'export class AppModule {}',
    '',
  ].join('\n'),
};

describe('controller query and route-registration invariants', () => {
  const scan = scanControllerContracts();
  // Built once at describe scope, like the real scan, so the second program
  // build is not charged to a single test's timeout.
  const fixture = scanControllerContracts(OUTCOME_FIXTURE);

  it('scans a non-vacuous share of the backend controller graph', () => {
    expect(scan.controllerFileCount).toBeGreaterThanOrEqual(400);
    expect(scan.controllerCount).toBeGreaterThanOrEqual(400);
    expect(scan.routeCount).toBeGreaterThanOrEqual(1500);
    expect(scan.queryMethodCount).toBeGreaterThanOrEqual(250);
    expect(scan.reachableModuleCount).toBeGreaterThanOrEqual(80);
    expect(scan.registeredRouteCount).toBeGreaterThanOrEqual(1500);
  });

  it('fails closed when a registration/query shape cannot be inspected', () => {
    expect(scan.unsupportedShapes).toEqual([]);
  });

  it('never mixes a whole-object @Query DTO with keyed @Query bindings', () => {
    expect(scan.mixedQueryBindings).toEqual([]);
  });

  it('registers no operation for the unapproved pilot outcome measurement', () => {
    // Feature 97 FR-013 / US-97.3 / SC-004: the closed rule over resolved
    // registrations finds nothing, after inspecting a non-vacuous graph.
    expect(scan.registeredRoutes.length).toBeGreaterThanOrEqual(1500);
    expect(
      scan.registeredRoutes.filter((route) => route.controllerTags.length > 0)
        .length,
    ).toBeGreaterThan(0);
    expect(outcomeMeasurementRoutes(scan.registeredRoutes)).toEqual([]);
  });

  it('detects a synthetic outcome-measurement route', () => {
    expect(fixture.unsupportedShapes).toEqual([]);
    expect(fixture.registeredRoutes).toHaveLength(2);
    const detected = outcomeMeasurementRoutes(fixture.registeredRoutes);
    expect(detected).toHaveLength(1);
    expect(detected[0]).toMatch(/^GET \/fixture\/pilot-outcome\/summary /);
    // Each marker is detected through a tag and a decorator name as well.
    for (const marker of OUTCOME_MEASUREMENT_MARKERS) {
      const route = { ...fixture.registeredRoutes[1] };
      expect(
        outcomeMeasurementRoutes([{ ...route, controllerTags: [marker] }]),
      ).toHaveLength(1);
      expect(
        outcomeMeasurementRoutes([
          {
            ...route,
            handlerDecorators: [
              marker.replace(/(^|-)([a-z])/g, (_m, _d, c: string) =>
                c.toUpperCase(),
              ),
            ],
          },
        ]),
      ).toHaveLength(1);
    }
  });

  it('registers matching literal routes before dynamic catch-all routes', () => {
    expect(scan.routeOrderCollisions).toEqual([]);
  });
});

// Feature 51 D3 anchor (US-51.1): the primitive that turns an observed handler
// response into a contract finding keeps behavior and release evidence closed.
describe('BPB-API-AUTHORITY primitive', () => {
  it('BP-BLUEPRINT-0380-AC-001 reports a swagger-declared route with a violating handler without making behavior or release evidence current', () => {
    const artifact = 'sha256:primitive-fixture';
    const document = {
      paths: {
        '/v1/primitive/widget': {
          get: {
            operationId: 'PrimitiveWidget_get',
            responses: {
              '200': {
                description: 'ok',
                content: {
                  'application/json': {
                    schema: { $ref: '#/components/schemas/PrimitiveWidgetDto' },
                  },
                },
              },
            },
          },
        },
      },
      components: {
        schemas: {
          PrimitiveWidgetDto: {
            type: 'object',
            required: ['id', 'count'],
            properties: {
              id: { type: 'string' },
              count: { type: 'integer' },
            },
          },
        },
      },
    };
    const key = 'GET /v1/primitive/widget';

    // The handler drops a required property and returns a wrong type.
    const violations = detectApiAuthorityHandlerContractViolations(document, [
      { method: 'GET', path: '/v1/primitive/widget', status: 200, body: { count: 'three' } },
    ]);
    expect(violations).toEqual([key]);
    // A conforming body for the same route produces no finding.
    expect(
      detectApiAuthorityHandlerContractViolations(document, [
        { method: 'GET', path: '/v1/primitive/widget', status: 200, body: { id: 'w1', count: 3 } },
      ]),
    ).toEqual([]);

    // Even with passing, artifact-bound behaviour and a complete release chain
    // recorded, the violation keeps both evidence facts non-current.
    const [entry] = buildApiAuthorityInventory(document, {
      artifact_digest: artifact,
      behavior: [{ operation_key: key, passed: true, artifact_digest: artifact }],
      release: [{ operation_key: key, chain_complete: true, artifact_digest: artifact }],
      handler_contract_violations: violations,
    });
    expect(entry.operation_key).toBe(key);
    expect(entry.schema_present).toEqual({
      current: true,
      reason: 'CURRENT',
      artifact_binding: artifact,
    });
    expect(entry.dto_names).toEqual(['PrimitiveWidgetDto']);
    expect(entry.behavior_evidence_current).toEqual({
      current: false,
      reason: 'HANDLER_CONTRACT_VIOLATION',
      artifact_binding: null,
    });
    expect(entry.release_evidence_current).toEqual({
      current: false,
      reason: 'HANDLER_CONTRACT_VIOLATION',
      artifact_binding: null,
    });
  });
});

describe('controller contract invariants', () => {
  const REGISTER = resolve(
    BACKEND_ROOT,
    '../docs/product/PRODUCT_REQUIREMENT_REGISTER.csv',
  );

  async function boundHandlers(): Promise<WorkflowHandlerBinding[]> {
    const bindings: WorkflowHandlerBinding[] = [];
    const files = sourceFilesUnder(SRC_ROOT).filter((file) =>
      file.endsWith('.controller.ts'),
    );
    for (const file of files) {
      if (!readFileSync(file, 'utf8').includes('@WorkflowTransition('))
        continue;
      const moduleExports = (await import(file)) as Record<string, unknown>;
      for (const exported of Object.values(moduleExports)) {
        if (typeof exported !== 'function') continue;
        const prefix = Reflect.getMetadata(PATH_METADATA, exported) as
          string | undefined;
        for (const name of Object.getOwnPropertyNames(exported.prototype)) {
          const handler = (exported.prototype as Record<string, unknown>)[
            name
          ] as object;
          const id = Reflect.getMetadata(WORKFLOW_TRANSITION_KEY, handler) as
            string | undefined;
          if (id === undefined) continue;
          const verb = Reflect.getMetadata(METHOD_METADATA, handler) as number;
          const path = Reflect.getMetadata(PATH_METADATA, handler) as string;
          bindings.push({
            transition_id: id,
            method: RequestMethod[verb],
            path: `${prefix ?? ''}/${path}`.replace(/^\/+/, ''),
          });
        }
      }
    }
    return bindings;
  }

  it('BP-BLUEPRINT-0464-AC-001 admits a mutating route only when an approved atomic row names its actor and thresholds', () => {
    const register = readFileSync(REGISTER, 'utf8')
      .split('\n')
      .map((line) => line.split(','));
    for (const entry of CONTRACT.transitions) {
      const row = register.find(
        (cells) => cells[3] === entry.owning_requirement_id,
      );
      expect(row?.[2]).toBe('ATOMIC_REQUIREMENT');
      expect(row?.[8]).toBe('APPROVED_REQUIREMENT');
      expect(
        evaluateWorkflowOutcomeAdmission(
          workflowDeclarationForEntry(entry),
          WORKFLOW_APPROVED_ATOMIC_ROWS,
        ).verdict,
      ).toBe('admitted_spec_only');
      // The same route under a row that does not name its actor is refused.
      const unnamed = WORKFLOW_APPROVED_ATOMIC_ROWS.map((r) => ({
        ...r,
        actors: [],
      }));
      const refused = evaluateWorkflowOutcomeAdmission(
        workflowDeclarationForEntry(entry),
        unnamed,
      );
      expect(refused.unapproved_elements).toEqual([
        { kind: 'actor', name: entry.capability },
      ]);
    }
  });

  it('BP-BLUEPRINT-0465-AC-001 refuses a transition removed from the contract in backend, generated client and acceptance', async () => {
    const bindings = await boundHandlers();
    expect(bindings.length).toBeGreaterThan(0);
    expect(findWorkflowBindingOrphans(CONTRACT, bindings)).toEqual([]);

    // Backend: the bound route with no contract entry is an orphan naming the route.
    const removed = workflowContractWithout(
      CONTRACT,
      bindings[0].transition_id,
      buildWorkflowTransitionContract,
    );
    expect(findWorkflowBindingOrphans(removed, bindings)).toEqual([
      `handler_without_entry:${bindings[0].method} ${bindings[0].path}`,
    ]);
    // Generated client and acceptance: both derive from the same removal.
    expect(projectWorkflowClientModel(removed).operations).toEqual([]);
    expect(
      checkWorkflowAcceptanceCoverage(
        bindings.map((b) => b.transition_id),
        removed,
      ),
    ).toEqual([`anchor_without_entry:${bindings[0].transition_id}`]);
    // A contract entry with no handler is also an orphan.
    expect(findWorkflowBindingOrphans(CONTRACT, [])).toEqual([
      `entry_without_handler:${CONTRACT.transitions[0].transition_id}`,
    ]);
  });
});

// ---------------------------------------------------------------------------
// Feature 41 Test Coverage Map anchors (graph-ux-journeys D3/D4).
// ---------------------------------------------------------------------------
describe('graph-ux-journeys D3 contract', () => {
  it('BP-PROFILE-AC-MATRIX-AC-001 Missing matrix cell or blanket N/A blocks acceptance', () => {
    expect(evaluateProfileMatrix(ux41CompleteMatrix()).accepted).toBe(true);

    const missing = ux41CompleteMatrix();
    missing.cells = missing.cells.filter(
      (c) => c.criterionId !== 'BP-GLOBAL-AC-007',
    );
    const missingVerdict = evaluateProfileMatrix(missing);
    expect(missingVerdict.accepted).toBe(false);
    expect(missingVerdict.failures).toEqual([
      { kind: 'missing_cell', ref: 'BP-GLOBAL-AC-007' },
    ]);

    const blanket = ux41CompleteMatrix();
    blanket.cells[2] = {
      criterionId: blanket.cells[2].criterionId,
      applicability: 'N/A',
      reason: 'feature disabled',
      evidenceRef: 'r',
      approver: 'owner-1',
      dependentClaims: ['claim-offline'],
    };
    const blanketVerdict = evaluateProfileMatrix(blanket);
    expect(blanketVerdict.failures).toEqual([
      { kind: 'blanket_na', ref: 'BP-GLOBAL-AC-003' },
    ]);
    // Only the dependent claim is invalidated.
    expect(blanketVerdict.invalidatedClaims).toEqual(['claim-offline']);
  });

  it('BP-UX-JOURNEY-PACKAGE-AC-001 An incomplete journey package cannot authorize UI implementation', () => {
    expect(evaluateJourneyPackage(ux41CompletePackage())).toEqual({
      authorizesUi: true,
      missing: [],
      dependentUiTask: 'unblocked',
    });
    const prototypeOnly = ux41CompletePackage();
    prototypeOnly.wireframes = (prototypeOnly.wireframes ?? []).map((w) => ({
      ...w,
      evidence: { id: w.evidence.id, kind: 'prototype' as const },
    }));
    const verdict = evaluateJourneyPackage(prototypeOnly);
    expect(verdict.authorizesUi).toBe(false);
    expect(verdict.dependentUiTask).toBe('blocked');
    expect(verdict.missing).toContain('wireframes');

    const selfApproved = ux41CompletePackage();
    selfApproved.approvals = [
      { role: 'product_owner', approverId: selfApproved.authorId },
      { role: 'engineering', approverId: 'eng-1' },
    ];
    expect(evaluateJourneyPackage(selfApproved).missing).toEqual([
      'approval.product_owner',
    ]);
  });

  it('BP-UX-NATIVE-TOKENS-AC-001 A shared token change keeps native semantics and credentials separate', () => {
    expect(
      evaluateTokenChange(ux41CleanTokenChange(), UX41_CREDENTIAL_CANARY),
    ).toEqual({ passes: true, failures: [] });

    const coupled = ux41CleanTokenChange();
    coupled.webStorageKeys.push('bp.session');
    coupled.nativeStorageKeys.push('bp.session');
    coupled.addedDependencies.push({
      surface: 'native',
      name: 'flutter_inappwebview',
    });
    coupled.artifacts.push(`{"seed":"${UX41_CREDENTIAL_CANARY}"}`);
    const kinds = evaluateTokenChange(coupled, UX41_CREDENTIAL_CANARY)
      .failures.map((f) => f.kind)
      .sort();
    expect(kinds).toEqual([
      'credential_canary',
      'shared_storage_key',
      'webview_dependency',
    ]);
  });
});

describe('graph-ux-journeys D4 behaviour', () => {
  it('BP-UX-SURFACE-AUTHORITY-AC-001 Inventory, generated types and prototypes grant no authority', () => {
    // The policy entry point performs no I/O and imports no framework: it can
    // never itself enable a route, SDK operation or job.
    const policyDir = join(SRC_ROOT, 'common', 'ux-journeys');
    for (const file of readdirSync(policyDir).filter((f) =>
      f.endsWith('.policy.ts'),
    )) {
      const source = readFileSync(join(policyDir, file), 'utf8');
      expect({
        file,
        imports: /from '(@nestjs|@prisma|\.\.\/prisma)/.test(source),
      }).toEqual({ file, imports: false });
    }
    const input = {
      releaseState: 'ADMITTED' as const,
      published: [
        {
          operationId: 'LMS_COURSE',
          surfaces: ['portal' as const],
          module: 'lms',
        },
      ],
      // Inventory rows, generated SDK operations and role labels.
      grantedOperations: new Set(['LMS_COURSE', 'GET /students', 'owner']),
      surface: 'portal' as const,
    };
    for (const boundary of ['navigation', 'api', 'job', 'deep_link'] as const) {
      expect(decideAtBoundary('LMS_COURSE', input, boundary)).toMatchObject({
        admitted: false,
        reason: 'prototype_module',
      });
      expect(decideAtBoundary('GET /students', input, boundary).reason).toBe(
        'not_published',
      );
    }
  });
});
