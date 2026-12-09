#!/usr/bin/env node
/**
 * INV-CONTRACT-009 — a query key the API advertises MUST survive the global
 * ValidationPipe and reach the handler.
 *
 * `backend/src/app-setup.ts` installs one global pipe with
 * `whitelist: true, forbidNonWhitelisted: true`. That pipe sees the WHOLE
 * Express query object for a keyless `@Query()` binding, and it rejects any key
 * that is not whitelisted on the bound DTO — whitelisting comes from
 * class-validator metadata alone, so an `@ApiPropertyOptional` with no
 * class-validator decorator documents a filter the server 400s on. R121 found
 * four list endpoints in exactly that state, including the enrollment filters
 * bulk report-card generation depends on. Nothing mechanically forbade it, so
 * it came back. This is that mechanism.
 *
 * WHAT IT COMPARES
 *   advertised keys  = `@ApiQuery({ name })` on the handler or its controller,
 *                      plus every `in: query` parameter `backend/openapi.json`
 *                      publishes for the matching operation
 *   accepted keys    = the class-validator-decorated properties of the type
 *                      bound to the handler's keyless `@Query()` parameter,
 *                      resolved through the whole base-type chain
 *
 * VERDICTS. REJECTED, UNVALIDATED and UNBOUND are ratcheted defects; every other verdict
 * exists because a real site in this repo produced it and an earlier draft
 * called it a defect:
 *
 *   OK           advertised and whitelisted — the key reaches the handler
 *   REJECTED     advertised, but absent from the DTO's whitelist. The pipe
 *                answers `property <key> should not exist` before the handler
 *                runs. This is the clause's own "Falsified by" line.
 *   UNVALIDATED  keyless `@Query()` bound to a type with zero class-validator
 *                properties (`any`, `Record<string,string>`, a bare interface).
 *                Nest's pipe skips such a metatype entirely, so EVERY unknown
 *                key is accepted — the clause's "genuinely unknown keys MUST
 *                still be rejected" half.
 *   KEYED        the handler binds only `@Query('key')` parameters. The pipe
 *                never sees a whole-object DTO there and never rejects, so an
 *                advertised key cannot be 400'd. Excluded from the defect set;
 *                reporting these would flag ~200 correct handlers.
 *   UNBOUND      a key is advertised on a handler that binds no query parameter
 *                at all. No whole-query DTO rejects unknown keys; a guard may
 *                still read it, but does not replace DTO validation. Counted and
 *                printed under its own tier and included in the shrink-only defect total.
 *   NESTED       the advertised name is a bracket/dotted path (`filter[x]`,
 *                `a.b`) into a nested object. class-validator whitelists on the
 *                top-level key, so matching the leaf name would be wrong.
 *                Resolved against the top-level segment instead.
 *
 * WHAT IT DOES NOT COVER (honest scope). It does not read client call sites —
 * a portal `params: { … }` or a Dart `queryParameters:` key that no controller
 * accepts is invisible here, because resolving those object literals needs the
 * portal's own type checker and the design's own measurement put that variant
 * at a ~25% raw false-positive rate. It also does not evaluate custom
 * `@UsePipes(new ValidationPipe({ whitelist: false }))` overrides per handler;
 * such an override is reported as an unsupported shape so it fails loudly
 * rather than silently relaxing the rule.
 *
 * USAGE
 *   node scripts/scan-query-contract-drift.mjs             # gate (exit 1 on drift)
 *   node scripts/scan-query-contract-drift.mjs --selftest  # prove it says YES and NO
 *   node scripts/scan-query-contract-drift.mjs --update    # tighten the baseline
 *   node scripts/scan-query-contract-drift.mjs --openapi <path>   # check a candidate spec
 *
 * Exit 1 = drift against the baseline, an uninspectable shape, or a spec
 * operation that matches no handler. Exit 2 = the scan itself is untrustworthy
 * (vacuous corpus, missing or corrupt baseline). Both are failures; 2 says the
 * ANSWER is unknown rather than bad.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { EMPTY_DTO_DECLARATION, typeIsDeclaredEmptyDto } from './declared-empty-dto.mjs';
import { compareScalarDebt, updateShrinkOnlyRatchet } from './shrink-only-ratchet.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(HERE, '..');
const BACKEND_ROOT = join(REPO_ROOT, 'backend');
const SRC_ROOT = join(BACKEND_ROOT, 'src');
const OPENAPI_PATH = join(BACKEND_ROOT, 'openapi.json');
const BASELINE = join(HERE, '.query-contract-drift-baseline');
const BASELINE_LABEL = 'scripts/.query-contract-drift-baseline';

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

// Nest's ValidationPipe refuses to validate these metatypes, so a @Query()
// bound to one of them is never whitelisted and never rejects anything.
const PIPE_SKIPPED_METATYPES = new Set([
  'String',
  'Boolean',
  'Number',
  'Array',
  'Object',
  'Buffer',
  'Date',
]);

const CLASS_VALIDATOR_FILE = /node_modules[\\/]class-validator[\\/]/;

// -- Non-vacuity floors (INV-VERIFY-011) -------------------------------------
// Measured on the tree these were written against; a scan that drops below any
// of them has stopped reading the code rather than found it clean.
const FLOORS = {
  controllerFiles: 400,
  routes: 1500,
  queryHandlers: 250,
  // Published query keys the scan read FROM THE CODE, whichever way they are
  // declared: an `@ApiQuery({ name })` decorator on the handler/controller, or
  // a class-validator-whitelisted property of the query DTO the handler binds.
  // This replaced `apiQueryNames: 90` (a decorator-only count, 94 at
  // c29d40b099) after query DTO classes correctly replaced 20 decorator names
  // that the DTO reader still reads and verifies; see
  // docs/evidence/gate-53-floor-rekey-20261127.md. Counted once per (handler,
  // key) pair. The decorator reader itself is proven by the --selftest
  // fixture, not by a production count.
  publishedKeysReadFromCode: 1880,
  openApiQueryParams: 700,
  matchedOperations: 280,
  candidateKeys: 700,
  // The floors that actually matter. `candidateKeys` only proves keys were
  // READ; `comparedKeys` proves they were CHECKED against a real whitelist.
  // If DTO resolution or the class-validator symbol lookup ever breaks, every
  // handler collapses to keyed/unvalidated, candidateKeys stays at 759, and the
  // scan reads clean while checking nothing. That is the exact shape of the
  // dead gate this repo carried for a year.
  wholeDtoHandlers: 120,
  distinctDtoTypes: 100,
  comparedKeys: 400,
};

// ---------------------------------------------------------------------------
// AST helpers
// ---------------------------------------------------------------------------

function sourceFilesUnder(directory) {
  const files = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const target = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...sourceFilesUnder(target));
    else if (
      target.endsWith('.ts') &&
      !target.endsWith('.d.ts') &&
      !target.endsWith('.spec.ts') &&
      !target.endsWith('.repo-contract.test.ts')
    ) {
      files.push(target);
    }
  }
  return files;
}

function decoratorsOf(node) {
  return ts.canHaveDecorators(node) ? (ts.getDecorators(node) ?? []) : [];
}

function decoratorCall(decorator) {
  return ts.isCallExpression(decorator.expression) ? decorator.expression : undefined;
}

function aliasedSymbol(checker, node) {
  let symbol = checker.getSymbolAtLocation(node);
  if (symbol && symbol.flags & ts.SymbolFlags.Alias) {
    symbol = checker.getAliasedSymbol(symbol);
  }
  return symbol;
}

function calledSymbolName(checker, call) {
  const callee = ts.isPropertyAccessExpression(call.expression)
    ? call.expression.name
    : call.expression;
  if (!ts.isIdentifier(callee)) return undefined;
  return aliasedSymbol(checker, callee)?.getName() ?? callee.text;
}

function callNamed(checker, node, name) {
  for (const decorator of decoratorsOf(node)) {
    const call = decoratorCall(decorator);
    if (call && calledSymbolName(checker, call) === name) return call;
  }
  return undefined;
}

function staticString(checker, expression) {
  if (ts.isStringLiteralLike(expression) || ts.isNoSubstitutionTemplateLiteral(expression)) {
    return expression.text;
  }
  const type = checker.getTypeAtLocation(expression);
  return type.isStringLiteral() ? type.value : undefined;
}

function locationOf(source, node) {
  const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line;
  return `${relative(REPO_ROOT, source.fileName)}:${line + 1}`;
}

function propertyNamed(object, name) {
  return object.properties.find(
    (property) =>
      ts.isPropertyAssignment(property) &&
      (ts.isIdentifier(property.name) || ts.isStringLiteralLike(property.name)) &&
      property.name.text === name
  );
}

function isStringLike(type) {
  if (type.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown)) return false;
  if (type.isUnion()) return type.types.some(isStringLike);
  const base = type.isLiteral() ? type.regularType : type;
  return Boolean(base.flags & ts.TypeFlags.StringLike);
}

function joinedRoute(prefix, route) {
  const combined = `/${['api/v1', prefix, route].filter(Boolean).join('/')}`
    .replace(/\/+/g, '/')
    .replace(/\/$/, '');
  return combined || '/';
}

/**
 * Only the top-level query key is whitelisted by class-validator. `filter[x]`
 * and `a.b` are bracket/dot paths into a nested object, so matching the LEAF
 * against the DTO's own properties reports a phantom defect on every correct
 * nested filter.
 */
export function topLevelKey(name) {
  const bracket = name.indexOf('[');
  const head = bracket === -1 ? name : name.slice(0, bracket);
  const dot = head.indexOf('.');
  return dot === -1 ? head : head.slice(0, dot);
}

// ---------------------------------------------------------------------------
// class-validator whitelist resolution
// ---------------------------------------------------------------------------

/**
 * True when some declaration of this property carries a decorator that resolves
 * into the class-validator package. `@ApiProperty`, `@Type`, `@Transform` and
 * `@Expose` deliberately do NOT count: class-validator's whitelist reads its own
 * metadata storage only, so a property decorated exclusively with those is
 * stripped and then rejected by forbidNonWhitelisted.
 */
function declarationIsValidated(checker, declaration) {
  for (const decorator of decoratorsOf(declaration)) {
    const call = decoratorCall(decorator);
    const callee = call
      ? ts.isPropertyAccessExpression(call.expression)
        ? call.expression.name
        : call.expression
      : decorator.expression;
    if (!ts.isIdentifier(callee)) continue;
    const symbol = aliasedSymbol(checker, callee);
    for (const symbolDeclaration of symbol?.declarations ?? []) {
      if (CLASS_VALIDATOR_FILE.test(symbolDeclaration.getSourceFile().fileName)) {
        return true;
      }
      // BrightPath validators may compose class-validator decorators (for
      // example IsCanonicalCurrencyCode calls IsString + IsIn and applies both
      // returned PropertyDecorators). The runtime whitelist sees that metadata;
      // stopping at the local factory symbol invents a REJECTED query key.
      let composesValidation = false;
      const visit = (node) => {
        if (composesValidation) return;
        if (ts.isCallExpression(node)) {
          const called = ts.isPropertyAccessExpression(node.expression)
            ? node.expression.name
            : node.expression;
          if (ts.isIdentifier(called)) {
            const calledSymbol = aliasedSymbol(checker, called);
            if (
              (calledSymbol?.declarations ?? []).some((candidate) =>
                CLASS_VALIDATOR_FILE.test(candidate.getSourceFile().fileName)
              )
            ) {
              const signature = checker.getResolvedSignature(node);
              const returnType = signature
                ? checker.getReturnTypeOfSignature(signature)
                : undefined;
              const returnsPropertyDecorator =
                returnType && checker.typeToString(returnType).includes('PropertyDecorator');
              if (returnsPropertyDecorator || called.text === 'registerDecorator') {
                composesValidation = true;
                return;
              }
            }
          }
        }
        ts.forEachChild(node, visit);
      };
      visit(symbolDeclaration);
      if (composesValidation) return true;
    }
  }
  return false;
}

function symbolIsValidated(checker, symbol) {
  return (symbol?.declarations ?? []).some(
    (declaration) =>
      (ts.isPropertyDeclaration(declaration) ||
        ts.isPropertySignature(declaration) ||
        ts.isParameterPropertyDeclaration?.(declaration, declaration.parent)) &&
      declarationIsValidated(checker, declaration)
  );
}

function baseTypesOf(type) {
  try {
    if (type.isClassOrInterface?.()) return type.getBaseTypes() ?? [];
  } catch {
    return [];
  }
  return [];
}

/**
 * Whether `name` is whitelisted on `type`.
 *
 * The base-type walk is mandatory, not defensive. `class FinanceStudentPagination
 * QueryDto extends PaginationQueryDto { limit = 100 }` re-declares `limit`
 * WITHOUT decorators purely to change the default; the derived declaration
 * shadows the decorated one at the type level while class-validator still reads
 * the inherited metadata at runtime. A single-level check reports six phantom
 * defects on this tree.
 */
function typeWhitelists(checker, type, name, seen = new Set()) {
  if (!type || seen.has(type)) return false;
  seen.add(type);
  if (type.isUnion?.() || type.isIntersection?.()) {
    return type.types.some((member) => typeWhitelists(checker, member, name, seen));
  }
  const property = checker.getPropertyOfType(type, name);
  if (property && symbolIsValidated(checker, property)) return true;
  return baseTypesOf(type).some((base) => typeWhitelists(checker, base, name, seen));
}

function whitelistedNames(checker, type, seen = new Set()) {
  const names = new Set();
  if (!type || seen.has(type)) return names;
  seen.add(type);
  if (type.isUnion?.() || type.isIntersection?.()) {
    for (const member of type.types) {
      for (const name of whitelistedNames(checker, member, seen)) names.add(name);
    }
    return names;
  }
  for (const property of checker.getPropertiesOfType(type)) {
    if (typeWhitelists(checker, type, property.getName())) names.add(property.getName());
  }
  for (const base of baseTypesOf(type)) {
    for (const name of whitelistedNames(checker, base, seen)) names.add(name);
  }
  return names;
}

/**
 * The metatype Nest hands the pipe, as a name, for the skip-list test.
 *
 * `getNonNullableType` is load-bearing. `@Query() query?: TvetCatalogQueryDto`
 * has the STATIC type `TvetCatalogQueryDto | undefined`, whose symbol is
 * undefined, so a naive read resolves it to `Object` and declares the handler
 * unvalidated. TypeScript's `design:type` metadata — which is what Nest
 * actually reads — ignores the `?` and emits the class, so the pipe validates
 * normally. That mistake produced this scanner's first two false positives
 * (TvetIndustryController.getTrades / .getPartners).
 */
function metatypeName(checker, type) {
  if (!type) return 'Object';
  const resolved = checker.getNonNullableType(type);
  if (resolved.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown)) return 'Object';
  const symbol = resolved.getSymbol?.() ?? resolved.aliasSymbol;
  return symbol?.getName() ?? 'Object';
}

// ---------------------------------------------------------------------------
// Backend scan
// ---------------------------------------------------------------------------

export function scanBackend() {
  const rootFiles = sourceFilesUnder(SRC_ROOT);
  const configPath = join(BACKEND_ROOT, 'tsconfig.json');
  const config = ts.parseJsonConfigFileContent(
    ts.readConfigFile(configPath, (file) => readFileSync(file, 'utf8')).config,
    ts.sys,
    BACKEND_ROOT
  );
  const program = ts.createProgram(rootFiles, config.options);
  return scanProgram(program, program.getTypeChecker(), rootFiles);
}

/**
 * The whole controller walk, parameterised by program so `--selftest` can drive
 * it over a hand-built fixture. A detector that is only ever exercised against
 * the real tree has never been shown to fire.
 */
export function scanProgram(program, checker, rootFiles) {
  const sources = rootFiles.map((file) => program.getSourceFile(file)).filter(Boolean);

  const handlers = [];
  const unsupportedShapes = [];
  const controllerFiles = new Set();
  let routeCount = 0;

  const apiQueryNamesOf = (node, source) => {
    const names = [];
    for (const decorator of decoratorsOf(node)) {
      const call = decoratorCall(decorator);
      if (!call || calledSymbolName(checker, call) !== 'ApiQuery') continue;
      const options = call.arguments[0];
      if (!options || !ts.isObjectLiteralExpression(options)) {
        unsupportedShapes.push(
          `${locationOf(source, call)} @ApiQuery options are not an object literal`
        );
        continue;
      }
      const nameProperty = propertyNamed(options, 'name');
      if (!nameProperty) {
        unsupportedShapes.push(`${locationOf(source, call)} @ApiQuery has no name`);
        continue;
      }
      const name = staticString(checker, nameProperty.initializer);
      if (name === undefined) {
        unsupportedShapes.push(
          `${locationOf(source, nameProperty)} @ApiQuery name is not a compile-time string`
        );
        continue;
      }
      names.push(name);
    }
    return names;
  };

  for (const source of sources) {
    for (const statement of source.statements) {
      if (!ts.isClassDeclaration(statement) || !statement.name) continue;
      const controllerCall = callNamed(checker, statement, 'Controller');
      if (!controllerCall) continue;
      controllerFiles.add(source.fileName);

      const prefixExpression = controllerCall.arguments[0];
      const prefix = prefixExpression ? staticString(checker, prefixExpression) : '';
      if (prefix === undefined) {
        unsupportedShapes.push(
          `${locationOf(source, prefixExpression)} controller path is not a compile-time string`
        );
        continue;
      }
      const controllerName = statement.name.text;
      const controllerApiQuery = apiQueryNamesOf(statement, source);

      // A handler- or controller-scoped ValidationPipe can change whitelist
      // semantics under this scanner's feet. Refuse to guess.
      const noteOverride = (node, label) => {
        const call = callNamed(checker, node, 'UsePipes');
        if (!call) return;
        const text = call.getText(source);
        if (
          /ValidationPipe/.test(text) &&
          /whitelist\s*:\s*false|forbidNonWhitelisted\s*:\s*false/.test(text)
        ) {
          unsupportedShapes.push(
            `${locationOf(source, call)} ${label} overrides the global whitelist semantics`
          );
        }
      };
      noteOverride(statement, controllerName);

      for (const member of statement.members) {
        if (!ts.isMethodDeclaration(member) || !member.name) continue;
        const methodName = member.name.getText(source);

        const routes = [];
        for (const decorator of decoratorsOf(member)) {
          const call = decoratorCall(decorator);
          const name = call && calledSymbolName(checker, call);
          if (!call || !name || !HTTP_DECORATORS.has(name)) continue;
          const pathExpression = call.arguments[0];
          const relativePath = pathExpression ? staticString(checker, pathExpression) : '';
          if (relativePath === undefined) {
            unsupportedShapes.push(
              `${locationOf(source, pathExpression)} route path is not a compile-time string`
            );
            continue;
          }
          routes.push({ verb: name.toLowerCase(), fullPath: joinedRoute(prefix, relativePath) });
          routeCount += 1;
        }
        if (!routes.length) continue;
        noteOverride(member, `${controllerName}.${methodName}`);

        let wholeQueryType;
        let wholeQueryNode;
        const keyedNames = [];
        for (const parameter of member.parameters) {
          for (const decorator of decoratorsOf(parameter)) {
            const call = decoratorCall(decorator);
            if (!call || calledSymbolName(checker, call) !== 'Query') continue;
            const first = call.arguments[0];
            if (!first) {
              wholeQueryType = checker.getNonNullableType(checker.getTypeAtLocation(parameter));
              wholeQueryNode = parameter;
              continue;
            }
            const firstType = checker.getTypeAtLocation(first);
            if (firstType.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown)) {
              unsupportedShapes.push(
                `${locationOf(source, first)} @Query key/pipe type cannot be resolved`
              );
            } else if (isStringLike(firstType)) {
              const key = staticString(checker, first);
              if (key === undefined) {
                unsupportedShapes.push(
                  `${locationOf(source, first)} @Query key is not a compile-time string`
                );
              } else {
                keyedNames.push(key);
              }
            } else {
              // @Query(pipe) binds the whole object.
              wholeQueryType = checker.getNonNullableType(checker.getTypeAtLocation(parameter));
              wholeQueryNode = parameter;
            }
          }
        }

        const hasWhole = Boolean(wholeQueryNode);
        const accepted = hasWhole ? whitelistedNames(checker, wholeQueryType) : new Set(keyedNames);
        const metatype = hasWhole ? metatypeName(checker, wholeQueryType) : undefined;
        const unvalidated =
          hasWhole &&
          (PIPE_SKIPPED_METATYPES.has(metatype) ||
            (accepted.size === 0 && !typeIsDeclaredEmptyDto(wholeQueryType)));

        handlers.push({
          controllerName,
          methodName,
          operationId: `${controllerName}_${methodName}`,
          location: `${locationOf(source, member)} ${controllerName}.${methodName}`,
          dtoLocation: wholeQueryNode ? locationOf(source, wholeQueryNode) : undefined,
          routes,
          hasWhole,
          metatype,
          accepted,
          keyedNames,
          unvalidated,
          apiQueryNames: [...controllerApiQuery, ...apiQueryNamesOf(member, source)],
        });
      }
    }
  }

  return {
    handlers,
    unsupportedShapes,
    controllerFileCount: controllerFiles.size,
    routeCount,
  };
}

// ---------------------------------------------------------------------------
// OpenAPI round-trip
// ---------------------------------------------------------------------------

export function openApiQueryAdvertisements(document) {
  const rows = [];
  let operationCount = 0;
  for (const [path, item] of Object.entries(document.paths ?? {})) {
    for (const [verb, operation] of Object.entries(item ?? {})) {
      if (!operation || typeof operation !== 'object' || !operation.responses) continue;
      operationCount += 1;
      for (const parameter of operation.parameters ?? []) {
        if (parameter?.in !== 'query' || typeof parameter.name !== 'string') continue;
        rows.push({
          path,
          verb: verb.toLowerCase(),
          operationId: operation.operationId,
          name: parameter.name,
        });
      }
    }
  }
  return { rows, operationCount };
}

// ---------------------------------------------------------------------------
// Correlation
// ---------------------------------------------------------------------------

/** `/api/v1/students/{id}` -> `/api/v1/students/:id` */
export function normalizeOpenApiPath(path) {
  return path.replace(/\{([^}]+)\}/g, ':$1');
}

export function correlate(scan, openApi) {
  const byOperationId = new Map();
  for (const handler of scan.handlers) {
    if (!byOperationId.has(handler.operationId)) byOperationId.set(handler.operationId, []);
    byOperationId.get(handler.operationId).push(handler);
  }
  const byRoute = new Map();
  for (const handler of scan.handlers) {
    for (const route of handler.routes) {
      const key = `${route.verb} ${route.fullPath}`;
      if (!byRoute.has(key)) byRoute.set(key, []);
      byRoute.get(key).push(handler);
    }
  }

  const advertised = new Map(); // handler -> Map(name -> Set(sources))
  const record = (handler, name, origin) => {
    if (!advertised.has(handler)) advertised.set(handler, new Map());
    const keys = advertised.get(handler);
    if (!keys.has(name)) keys.set(name, new Set());
    keys.get(name).add(origin);
  };

  for (const handler of scan.handlers) {
    for (const name of handler.apiQueryNames) record(handler, name, '@ApiQuery');
  }

  const unmatchedOperations = new Set();
  const matchedOperations = new Set();
  for (const row of openApi.rows) {
    let candidates = row.operationId ? byOperationId.get(row.operationId) : undefined;
    if (!candidates?.length) {
      candidates = byRoute.get(`${row.verb} ${normalizeOpenApiPath(row.path)}`);
    }
    if (!candidates?.length) {
      unmatchedOperations.add(
        `${row.verb.toUpperCase()} ${row.path} (${row.operationId ?? 'no operationId'})`
      );
      continue;
    }
    matchedOperations.add(row.operationId ?? `${row.verb} ${row.path}`);
    // Two handlers can legitimately share an operationId only when they share a
    // route; requiring the key on ALL of them would invent a defect on the one
    // Nest never registers. Attribute to the first that already accepts it,
    // otherwise to the first candidate.
    const owner =
      candidates.find((handler) => handler.accepted.has(topLevelKey(row.name))) ?? candidates[0];
    record(owner, row.name, 'openapi.json');
  }

  const findings = [];
  let candidateKeys = 0;
  const tally = { OK: 0, REJECTED: 0, UNVALIDATED: 0, KEYED: 0, UNBOUND: 0, NESTED: 0 };
  // Which reader of the code declared each advertised (handler, key) pair. A
  // key only openapi.json publishes, with neither a decorator nor a whitelisted
  // DTO property behind it, was not read from the code and does not count.
  const keySources = { decoratorOnly: 0, dtoPropertyOnly: 0, both: 0, total: 0 };

  for (const [handler, keys] of advertised) {
    for (const [name, origins] of keys) {
      candidateKeys += 1;
      const key = topLevelKey(name);
      const nested = key !== name;

      const fromDecorator = origins.has('@ApiQuery');
      const fromDtoProperty = handler.hasWhole && !handler.unvalidated && handler.accepted.has(key);
      if (fromDecorator && fromDtoProperty) keySources.both += 1;
      else if (fromDecorator) keySources.decoratorOnly += 1;
      else if (fromDtoProperty) keySources.dtoPropertyOnly += 1;
      if (fromDecorator || fromDtoProperty) keySources.total += 1;

      if (!handler.hasWhole) {
        if (handler.keyedNames.length) {
          tally.KEYED += 1;
          continue; // the pipe never rejects a keyed binding
        }
        tally.UNBOUND += 1;
        findings.push({
          tier: 'UNBOUND',
          key: name,
          location: handler.location,
          origins: [...origins].join('+'),
          why: 'advertised on a handler that binds no query parameter — the key reaches nothing',
        });
        continue;
      }

      if (handler.unvalidated) continue; // reported once per handler below

      if (handler.accepted.has(key)) {
        if (nested) tally.NESTED += 1;
        else tally.OK += 1;
        continue;
      }
      tally.REJECTED += 1;
      findings.push({
        tier: 'REJECTED',
        key: name,
        location: handler.location,
        dto: handler.dtoLocation,
        metatype: handler.metatype,
        origins: [...origins].join('+'),
        why: `\`${key}\` is not whitelisted on ${handler.metatype} — forbidNonWhitelisted answers "property ${key} should not exist"`,
      });
    }
  }

  for (const handler of scan.handlers) {
    if (!handler.unvalidated) continue;
    tally.UNVALIDATED += 1;
    findings.push({
      tier: 'UNVALIDATED',
      key: '*',
      location: handler.location,
      dto: handler.dtoLocation,
      metatype: handler.metatype,
      origins: 'binding',
      why: `keyless @Query() bound to \`${handler.metatype}\` with no class-validator property — every unknown key is accepted`,
    });
  }

  const comparedKeys = tally.OK + tally.NESTED + tally.REJECTED;
  return {
    findings,
    tally,
    keySources,
    candidateKeys,
    comparedKeys,
    unmatchedOperations: [...unmatchedOperations],
    matchedOperationCount: matchedOperations.size,
  };
}

// ---------------------------------------------------------------------------
// Baseline
// ---------------------------------------------------------------------------

export function parseScalarBaseline(text) {
  const records = text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'));
  if (records.length !== 1 || !/^\d+$/.test(records[0])) {
    throw new Error('expected exactly one numeric baseline record');
  }
  return Number(records[0]);
}

// ---------------------------------------------------------------------------
// Self-test — proves the detector can say both YES and NO
// ---------------------------------------------------------------------------

function ratchetedDefects(result) {
  return result.findings.filter(
    (f) => f.tier === 'REJECTED' || f.tier === 'UNVALIDATED' || f.tier === 'UNBOUND'
  );
}

function selftest() {
  const failures = [];
  const check = (label, actual, expected) => {
    const ok = JSON.stringify(actual) === JSON.stringify(expected);
    console.log(`  ${ok ? 'pass' : 'FAIL'}  ${label}`);
    if (!ok)
      failures.push(`${label}: got ${JSON.stringify(actual)} want ${JSON.stringify(expected)}`);
  };

  // --- unit: top-level key extraction -------------------------------------
  check('topLevelKey plain', topLevelKey('studentId'), 'studentId');
  check('topLevelKey bracket', topLevelKey('filter[status]'), 'filter');
  check('topLevelKey dotted', topLevelKey('page.size'), 'page');

  check('normalizeOpenApiPath', normalizeOpenApiPath('/api/v1/x/{id}/y/{k}'), '/api/v1/x/:id/y/:k');

  // --- unit: baseline parser fails closed ---------------------------------
  check('baseline parses', parseScalarBaseline('# note\n7\n'), 7);
  let threw = false;
  try {
    parseScalarBaseline('# only comments\n');
  } catch {
    threw = true;
  }
  check('baseline rejects empty', threw, true);
  threw = false;
  try {
    parseScalarBaseline('3\n4\n');
  } catch {
    threw = true;
  }
  check('baseline rejects two records', threw, true);

  // --- end-to-end on a hand-built program ---------------------------------
  // A synthetic in-memory backend with one clean handler and three defects.
  const fixture = buildFixtureProgram();
  const names = (tier) =>
    fixture.findings
      .filter((f) => f.tier === tier)
      .map((f) => `${f.location.split(' ').pop()}:${f.key}`)
      .sort();

  check('fixture flags the advertised-but-unwhitelisted key', names('REJECTED'), [
    'CleanController.declared:leak',
    'CleanController.mixed:onlyApiProperty',
    'CleanController.stale:ghost',
  ]);
  check('fixture flags the zero-validation DTO', names('UNVALIDATED'), [
    'CleanController.bare:*',
    'CleanController.loose:*',
  ]);
  check(
    'fixture accepts the whitelisted key (says NO)',
    fixture.findings.some((f) => ['status', 'limit', 'currency'].includes(f.key)),
    false
  );
  check(
    'fixture resolves a composed custom validator as whitelist metadata',
    fixture.tally.OK >= 3,
    true
  );
  check('fixture counts the inherited property as whitelisted', fixture.tally.OK >= 2, true);
  check(
    'fixture does not flag a keyed-only handler',
    fixture.findings.some((f) => f.location.includes('.keyed')),
    false
  );
  // Regression lock: `@Query() q?: Dto` is `Dto | undefined` statically but
  // `Dto` in design:type metadata. Reading the union symbol yields `Object` and
  // invents an UNVALIDATED defect — it did, on two real TVET handlers.
  check(
    'fixture does not call an optional @Query() parameter unvalidated',
    fixture.findings.some((f) => f.location.includes('.optional')),
    false
  );

  // --- the openapi.json arm, driven with synthetic operations --------------
  // This is the arm that does the real work on the tree (478 of 478 compared
  // keys arrive this way), so it must be shown to say both YES and NO.
  const viaOpenApi = correlate(fixture.scan, {
    operationCount: 2,
    rows: [
      { path: '/api/v1/clean/ok', verb: 'get', operationId: 'CleanController_ok', name: 'status' },
      {
        path: '/api/v1/clean/ok',
        verb: 'get',
        operationId: 'CleanController_ok',
        name: 'ghostFromSpec',
      },
      // operationId absent -> path+verb fallback must still resolve it
      { path: '/api/v1/clean/stale', verb: 'get', operationId: undefined, name: 'alsoGhost' },
      // published only through the bound DTO's property (no decorator)
      {
        path: '/api/v1/clean/stale',
        verb: 'get',
        operationId: 'CleanController_stale',
        name: 'status',
      },
    ],
  });
  const openApiRejects = viaOpenApi.findings
    .filter((f) => f.tier === 'REJECTED' && f.origins.includes('openapi.json'))
    .map((f) => f.key)
    .sort();
  check('openapi arm flags a spec key the DTO does not whitelist', openApiRejects, [
    'alsoGhost',
    'ghostFromSpec',
  ]);
  check(
    'openapi arm stays silent on a whitelisted spec key',
    viaOpenApi.findings.some((f) => f.key === 'status'),
    false
  );
  check('openapi arm resolves every synthetic operation', viaOpenApi.unmatchedOperations, []);

  const unboundScan = {
    ...fixture.scan,
    handlers: fixture.scan.handlers.map((h) => ({ ...h, hasWhole: false, keyedNames: [] })),
  };
  const unboundResult = correlate(unboundScan, {
    operationCount: 1,
    rows: [
      { path: '/api/v1/clean/ok', verb: 'get', operationId: 'CleanController_ok', name: 'status' },
    ],
  });
  check(
    'an advertised query with no binding is ratcheted as a defect',
    ratchetedDefects(unboundResult).some((f) => f.tier === 'UNBOUND' && f.key === 'status'),
    true
  );

  // --- the decorator reader, proven on the fixture (not a production count)
  // The production floor counts keys from both readers together, so this is
  // the separate proof that the @ApiQuery reader itself still reads names.
  check(
    'decorator reader reads every @ApiQuery name in the fixture',
    fixture.scan.handlers.flatMap((h) => h.apiQueryNames).sort(),
    [
      'anything',
      'currency',
      'ghost',
      'leak',
      'limit',
      'notDeclared',
      'onlyApiProperty',
      'status',
      'status',
    ]
  );
  // --- the floored total attributes each key to the reader that declared it
  // decorator-only: stale.ghost, mixed.onlyApiProperty, loose.anything,
  // declared.leak, keyed.notDeclared; both: ok.status/limit/currency and
  // optional.status; DTO-property-only: stale.status (spec row, no
  // decorator). ghostFromSpec and alsoGhost have neither and do not count.
  check('published keys are counted by the reader that declared them', viaOpenApi.keySources, {
    decoratorOnly: 5,
    dtoPropertyOnly: 1,
    both: 4,
    total: 10,
  });

  // --- fail-closed on a semantics-changing pipe override -------------------
  check(
    'a per-handler whitelist:false override is reported as uninspectable',
    fixture.scan.unsupportedShapes.map((line) => line.replace(/^\S+ /, '')),
    ['OverrideController.x overrides the global whitelist semantics']
  );

  const unmatchable = correlate(fixture.scan, {
    operationCount: 1,
    rows: [{ path: '/api/v1/nowhere', verb: 'get', operationId: 'GhostController_x', name: 'q' }],
  });
  check(
    'openapi arm reports an operation that matches no handler',
    unmatchable.unmatchedOperations.length,
    1
  );

  if (failures.length) {
    console.error(`\nselftest FAILED (${failures.length}):`);
    for (const failure of failures) console.error(`  ${failure}`);
    process.exit(1);
  }
  console.log(
    '\nselftest OK — the detector fires on planted defects and stays silent on correct code'
  );
}

/** Compile a synthetic controller + DTO set entirely in memory. */
function buildFixtureProgram() {
  const files = {
    '/fx/class-validator-stub.d.ts':
      'export declare function IsOptional(): PropertyDecorator;\n' +
      'export declare function IsString(): PropertyDecorator;\n' +
      'export declare function IsIn(v: readonly string[]): PropertyDecorator;\n' +
      'export declare function Allow(): PropertyDecorator;\n',
    '/fx/swagger-stub.d.ts':
      'export declare function ApiProperty(o?: any): PropertyDecorator;\n' +
      'export declare function ApiQuery(o: any): MethodDecorator & ClassDecorator;\n',
    '/fx/nest-stub.d.ts':
      'export declare function Controller(p?: string): ClassDecorator;\n' +
      'export declare function Get(p?: string): MethodDecorator;\n' +
      'export declare function Query(k?: any): ParameterDecorator;\n' +
      'export declare function UsePipes(...p: any[]): MethodDecorator & ClassDecorator;\n' +
      'export declare class ValidationPipe { constructor(o?: any); }\n',
    '/fx/custom.ts':
      "import { IsIn, IsString } from '/fx/class-validator-stub';\n" +
      'export function IsCurrency(): PropertyDecorator {\n' +
      '  const stringRule = IsString();\n' +
      "  const supportedRule = IsIn(['KES', 'USD']);\n" +
      '  return (target, key) => { stringRule(target, key); supportedRule(target, key); };\n' +
      '}\n',
    '/fx/dto.ts':
      "import { IsOptional, IsString } from '/fx/class-validator-stub';\n" +
      "import { IsCurrency } from '/fx/custom';\n" +
      "import { ApiProperty } from '/fx/swagger-stub';\n" +
      'export class BaseQueryDto {\n' +
      '  @IsOptional() limit?: number;\n' +
      '}\n' +
      'export class GoodQueryDto extends BaseQueryDto {\n' +
      '  limit = 100;\n' + // shadows the decorated base property — must NOT flag
      '  @IsString() status?: string;\n' +
      '  @IsCurrency() currency?: string;\n' +
      '  @ApiProperty() onlyApiProperty?: string;\n' + // documented, NOT whitelisted
      '}\n' +
      `/** ${EMPTY_DTO_DECLARATION}. */\n` +
      'export class NoKeysQueryDto {}\n' +
      '/** Accidentally empty. */\n' +
      'export class BareQueryDto {}\n',
    '/fx/controller.ts':
      "import { Controller, Get, Query } from '/fx/nest-stub';\n" +
      "import { ApiQuery } from '/fx/swagger-stub';\n" +
      "import { BareQueryDto, GoodQueryDto, NoKeysQueryDto } from '/fx/dto';\n" +
      "@Controller('clean')\n" +
      'export class CleanController {\n' +
      "  @Get('ok')\n" +
      "  @ApiQuery({ name: 'status' })\n" +
      "  @ApiQuery({ name: 'limit' })\n" +
      "  @ApiQuery({ name: 'currency' })\n" +
      '  ok(@Query() q: GoodQueryDto) { return q; }\n' +
      "  @Get('stale')\n" +
      "  @ApiQuery({ name: 'ghost' })\n" +
      '  stale(@Query() q: GoodQueryDto) { return q; }\n' +
      "  @Get('mixed')\n" +
      "  @ApiQuery({ name: 'onlyApiProperty' })\n" +
      '  mixed(@Query() q: GoodQueryDto) { return q; }\n' +
      "  @Get('loose')\n" +
      "  @ApiQuery({ name: 'anything' })\n" +
      '  loose(@Query() q: Record<string, string>) { return q; }\n' +
      // A declared accepts-no-keys DTO is validated (every key is 400'd), so it
      // is not UNVALIDATED; a key advertised against it is still REJECTED.
      "  @Get('declared')\n" +
      "  @ApiQuery({ name: 'leak' })\n" +
      '  declared(@Query() q: NoKeysQueryDto) { return q; }\n' +
      "  @Get('bare')\n" +
      '  bare(@Query() q: BareQueryDto) { return q; }\n' +
      "  @Get('keyed')\n" +
      "  @ApiQuery({ name: 'notDeclared' })\n" +
      "  keyed(@Query('page') p: string) { return p; }\n" +
      // `design:type` ignores `?`, so Nest still hands the pipe the class.
      "  @Get('optional')\n" +
      "  @ApiQuery({ name: 'status' })\n" +
      '  optional(@Query() q?: GoodQueryDto) { return q; }\n' +
      '}\n',
    // A handler that opts out of the global whitelist changes the semantics
    // this scanner reasons about. It must fail loudly, not be assumed benign.
    '/fx/override.ts':
      "import { Controller, Get, Query, UsePipes, ValidationPipe } from '/fx/nest-stub';\n" +
      "import { GoodQueryDto } from '/fx/dto';\n" +
      "@Controller('override')\n" +
      'export class OverrideController {\n' +
      "  @Get('x')\n" +
      '  @UsePipes(new ValidationPipe({ whitelist: false }))\n' +
      '  x(@Query() q: GoodQueryDto) { return q; }\n' +
      '}\n',
  };

  const options = {
    target: ts.ScriptTarget.ES2021,
    experimentalDecorators: true,
    emitDecoratorMetadata: true,
    strict: false,
    noLib: true,
    types: [],
  };
  const host = ts.createCompilerHost(options, true);
  const originalGetSourceFile = host.getSourceFile.bind(host);
  host.getSourceFile = (fileName, languageVersion, onError, shouldCreate) => {
    if (files[fileName] !== undefined) {
      return ts.createSourceFile(fileName, files[fileName], languageVersion, true);
    }
    return originalGetSourceFile(fileName, languageVersion, onError, shouldCreate);
  };
  host.fileExists = (fileName) => files[fileName] !== undefined;
  host.readFile = (fileName) => files[fileName];
  host.resolveModuleNames = (moduleNames) =>
    moduleNames.map((name) => {
      const candidate = `${name}.d.ts`;
      if (files[candidate]) return { resolvedFileName: candidate, extension: '.d.ts' };
      if (files[`${name}.ts`]) return { resolvedFileName: `${name}.ts`, extension: '.ts' };
      return undefined;
    });

  const program = ts.createProgram(Object.keys(files), options, host);
  const checker = program.getTypeChecker();

  // The fixture stubs stand in for node_modules/class-validator, so the
  // package-path test must accept them for the duration of this program.
  const realTest = CLASS_VALIDATOR_FILE.test.bind(CLASS_VALIDATOR_FILE);
  CLASS_VALIDATOR_FILE.test = (value) =>
    realTest(value) || value === '/fx/class-validator-stub.d.ts';
  try {
    const scan = scanProgram(program, checker, Object.keys(files));
    return { scan, ...correlate(scan, { rows: [], operationCount: 0 }) };
  } finally {
    CLASS_VALIDATOR_FILE.test = realTest;
  }
}

// ---------------------------------------------------------------------------

function main() {
  if (process.argv.includes('--selftest')) {
    console.log('INV-CONTRACT-009 detector selftest');
    selftest();
    return;
  }
  const update = process.argv.includes('--update');

  // `--openapi <path>` checks a candidate spec (say, a freshly exported one)
  // before it is committed. It cannot be used to soften the gate: pointing it
  // at a thin or empty document trips the non-vacuity floors and exits 2.
  const openApiFlag = process.argv.indexOf('--openapi');
  const openApiPath = openApiFlag === -1 ? OPENAPI_PATH : process.argv[openApiFlag + 1];
  if (!openApiPath) {
    console.error('--openapi needs a path');
    process.exit(2);
  }

  const scan = scanBackend();
  const document = JSON.parse(readFileSync(openApiPath, 'utf8'));
  const openApi = openApiQueryAdvertisements(document);
  const result = correlate(scan, openApi);

  const apiQueryNameCount = scan.handlers.reduce((n, h) => n + h.apiQueryNames.length, 0);
  const queryHandlerCount = scan.handlers.filter((h) => h.hasWhole || h.keyedNames.length).length;
  const wholeDtoHandlers = scan.handlers.filter((h) => h.hasWhole);
  const distinctDtoTypes = new Set(wholeDtoHandlers.map((h) => h.metatype)).size;

  const vacuous = [];
  if (scan.controllerFileCount < FLOORS.controllerFiles)
    vacuous.push(`controller files ${scan.controllerFileCount} < ${FLOORS.controllerFiles}`);
  if (scan.routeCount < FLOORS.routes) vacuous.push(`routes ${scan.routeCount} < ${FLOORS.routes}`);
  if (queryHandlerCount < FLOORS.queryHandlers)
    vacuous.push(`query handlers ${queryHandlerCount} < ${FLOORS.queryHandlers}`);
  if (result.keySources.total < FLOORS.publishedKeysReadFromCode) {
    vacuous.push(
      `published query keys read from code (@ApiQuery or query-DTO property) ` +
        `${result.keySources.total} < ${FLOORS.publishedKeysReadFromCode}`
    );
  }
  if (openApi.rows.length < FLOORS.openApiQueryParams)
    vacuous.push(`openapi query params ${openApi.rows.length} < ${FLOORS.openApiQueryParams}`);
  if (result.matchedOperationCount < FLOORS.matchedOperations)
    vacuous.push(
      `matched operations ${result.matchedOperationCount} < ${FLOORS.matchedOperations}`
    );
  if (result.candidateKeys < FLOORS.candidateKeys)
    vacuous.push(`candidate keys ${result.candidateKeys} < ${FLOORS.candidateKeys}`);
  if (wholeDtoHandlers.length < FLOORS.wholeDtoHandlers)
    vacuous.push(
      `whole-object @Query() handlers ${wholeDtoHandlers.length} < ${FLOORS.wholeDtoHandlers}`
    );
  if (distinctDtoTypes < FLOORS.distinctDtoTypes)
    vacuous.push(`distinct query DTO types ${distinctDtoTypes} < ${FLOORS.distinctDtoTypes}`);
  if (result.comparedKeys < FLOORS.comparedKeys)
    vacuous.push(
      `keys actually compared against a whitelist ${result.comparedKeys} < ${FLOORS.comparedKeys}`
    );

  console.log(
    `INV-CONTRACT-009: ${scan.controllerFileCount} controller files, ${scan.routeCount} routes, ` +
      `${queryHandlerCount} query handlers, ${apiQueryNameCount} @ApiQuery names, ` +
      `${openApi.rows.length} openapi query params (${result.matchedOperationCount} operations matched), ` +
      `${result.candidateKeys} advertised keys examined`
  );
  console.log(
    `  ${wholeDtoHandlers.length} whole-object @Query() handlers over ${distinctDtoTypes} DTO types; ` +
      `${result.comparedKeys} keys compared against a class-validator whitelist`
  );
  console.log(
    `  ${result.keySources.total} published keys read from code ` +
      `(decorator-only=${result.keySources.decoratorOnly} ` +
      `dto-property-only=${result.keySources.dtoPropertyOnly} both=${result.keySources.both})`
  );
  console.log(
    `  ok=${result.tally.OK} nested=${result.tally.NESTED} keyed=${result.tally.KEYED} ` +
      `unbound=${result.tally.UNBOUND} REJECTED=${result.tally.REJECTED} UNVALIDATED=${result.tally.UNVALIDATED}`
  );

  const defects = ratchetedDefects(result);
  for (const finding of defects) {
    console.log(`  [${finding.tier}] ${finding.location}  ?${finding.key}  (${finding.origins})`);
    console.log(`      ${finding.why}`);
  }
  const unbound = result.findings.filter((f) => f.tier === 'UNBOUND');
  if (unbound.length) {
    console.log(`  -- ${unbound.length} UNBOUND (documented but no @Query binding; ratcheted) --`);
    for (const finding of unbound.slice(0, 20)) {
      console.log(`     ${finding.location}  ?${finding.key}  (${finding.origins})`);
    }
  }

  if (vacuous.length) {
    console.error('\nINV-CONTRACT-009 scan is VACUOUS — it stopped reading the code:');
    for (const line of vacuous) console.error(`  ${line}`);
    process.exit(2);
  }
  if (scan.unsupportedShapes.length) {
    console.error('\nFAIL: query/route shapes this scanner cannot inspect (fail closed):');
    for (const shape of scan.unsupportedShapes) console.error(`  ${shape}`);
    process.exit(1);
  }
  if (result.unmatchedOperations.length) {
    console.error(
      `\nFAIL: ${result.unmatchedOperations.length} openapi operations with query params match no handler (stale openapi.json?):`
    );
    for (const line of result.unmatchedOperations.slice(0, 20)) console.error(`  ${line}`);
    process.exit(1);
  }

  if (update) {
    const transition = updateShrinkOnlyRatchet({
      baselinePath: BASELINE,
      current: defects.length,
      parseBaseline: parseScalarBaseline,
      compare: compareScalarDebt,
      serialize: (current, _baseline, original) => {
        const comments = original.split('\n').filter((line) => line.trim().startsWith('#'));
        return `${[`${current}`, ...comments].join('\n')}\n`;
      },
      label: 'query-contract drift baseline',
    });
    console.log(`baseline ${transition.changed ? 'tightened' : 'unchanged'} at ${defects.length}`);
    return;
  }

  let baseline;
  try {
    baseline = parseScalarBaseline(readFileSync(BASELINE, 'utf8'));
  } catch (error) {
    console.error(`\nmissing or unreadable baseline at ${BASELINE_LABEL}: ${error.message}`);
    process.exit(2);
  }
  if (defects.length > baseline) {
    console.error(
      `\nFAIL: advertised-but-rejected query keys ${defects.length} > baseline ${baseline}`
    );
    process.exit(1);
  }
  if (defects.length < baseline) {
    console.error(
      `\nadvertised-but-rejected query keys dropped ${baseline} -> ${defects.length}. ` +
        'Tighten it: node scripts/scan-query-contract-drift.mjs --update'
    );
    process.exit(1);
  }
  console.log(`\nOK: ${defects.length} advertised-but-rejected query keys (baseline ${baseline})`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
