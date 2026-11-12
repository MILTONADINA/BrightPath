import { readdirSync, readFileSync } from 'fs';
import { dirname, join, relative, resolve } from 'path';
import ts = require('typescript');
import { buildApiAuthorityInventory } from './api-inventory/api-authority-inventory.builder';
import { detectApiAuthorityHandlerContractViolations } from './api-inventory/api-authority-handler-conformance.helper';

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
}

interface ControllerDefinition {
  declaration: ts.ClassDeclaration;
  prefix: string;
  routes: RouteDefinition[];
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

function scanControllerContracts(): ScanResult {
  const rootFiles = sourceFilesUnder(SRC_ROOT);
  const configPath = join(BACKEND_ROOT, 'tsconfig.json');
  const config = ts.parseJsonConfigFileContent(
    ts.readConfigFile(configPath, (file) => readFileSync(file, 'utf8')).config,
    ts.sys,
    BACKEND_ROOT,
  );
  const program = ts.createProgram(rootFiles, config.options);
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
          });
          routeCount += 1;
        }
      }
      controllers.set(statement, { declaration: statement, prefix, routes });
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

  const registeredRoutes: Array<
    RouteDefinition & { fullPath: string; moduleName: string }
  > = [];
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
  };
}

describe('controller query and route-registration invariants', () => {
  const scan = scanControllerContracts();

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
