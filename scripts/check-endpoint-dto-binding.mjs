#!/usr/bin/env node
/**
 * INV-SEC-008 lane — every handler parameter carrying client input MUST be
 * bound to something that actually validates it at runtime.
 *
 * Also the binding half of INV-CONTRACT-038 (a client scalar is validated at
 * the boundary by a DTO, not inside a helper). This scanner proves only that
 * a keyed/keyless @Query/@Body parameter resolves to a class-validator DTO and
 * that the global pipe keeps whitelist/forbidNonWhitelisted/transform. It does
 * NOT see which rules a DTO carries: a keyless @Query() DTO counts as bound, so
 * the required/enum/format/unknown-parameter rules of that clause are proven
 * only by the app-version Jest specs (app-version.integration.spec.ts,
 * app-version.controller.spec.ts and app-version.helpers.spec.ts).
 *
 * WHY THIS EXISTS
 * ---------------
 * NestJS validates a parameter only when its emitted `design:paramtypes`
 * metatype is a class the ValidationPipe agrees to inspect. Everything else is
 * waved through in total silence: `any`, `unknown`, `object`, `Record<..>`, an
 * inline type literal, an interface, a bare array, a type imported with
 * `import type`, and every named `@Body('key')` / `@Query('key')` binding.
 * The handler then hands unvalidated client input straight to Prisma.
 *
 * scripts/check-controller-dto-bindings.mjs (gate for INV-CONTRACT-011) already
 * covers the commonest shape — a KEYLESS `@Body()`/`@Query()` whose type must
 * resolve to a class-validator-decorated class. This scanner covers the four
 * blind spots that let the same class come back around it:
 *
 *   1. FILE SCOPE. That gate filters source paths on the fragment
 *      `/backend/src/`, but TypeScript keeps the paths listed directly in
 *      tsconfig `fileNames` RELATIVE (`backend/src/app.controller.ts`) and only
 *      resolves imported ones to absolute. Seven shipped controllers —
 *      app, academic, academic-terms, academic-courses, academic-grade-levels,
 *      academic-programs-courses and health/health-profile — therefore have
 *      never been inspected by it. This scanner resolves every path first and
 *      sees 441 controllers where that gate sees 433.
 *   1b. FILE NAMING. That gate also requires a `.controller.ts` suffix, so
 *      `backend/src/events/events.gateway.ts` — a real `@Controller('events')`
 *      whose @Public() SSE route takes the caller's JWT as `@Query('token')` —
 *      has never been opened either. This scanner finds controllers by the
 *      DECORATOR, not by the filename.
 *   2. PIPE-BOUND PARAMETERS. That gate only looks at decorators called with
 *      ZERO arguments, so `@Body(SomePipe) dtos: CreateGradeDto[]` is invisible
 *      to it. Swapping `BulkGradesArrayPipe` for a pipe that does not validate
 *      would keep it green.
 *   3. THE PIPELINE ITSELF. All 766 keyless bindings depend on ONE registration
 *      in app-setup.ts. Deleting `whitelist: true` there disarms every one of
 *      them, and nothing — not that gate, not backend/src/main.spec.ts, whose
 *      only pipe assertions are `expect(pipeCall).toBeDefined()` and a
 *      conditional `if (pipe && pipe.exceptionFactory)` — would go red.
 *
 * Plus the contract half, from a completely independent direction: what
 * backend/openapi.json publishes about each operation's request body, joined to
 * the AST by Nest's `Class_method` operationId.
 *
 * PRECISION
 * ---------
 * A parameter is only reported on positive evidence that nothing can validate
 * it. Four non-violation verdicts exist, each because a real site in this repo
 * uses it and an earlier draft called it a defect:
 *
 *   DTO             keyless binding to a class carrying class-validator
 *                   metadata on itself, an ancestor, or a PartialType/PickType/
 *                   OmitType/IntersectionType source
 *   PIPED           the decorator carries a validating pipe
 *                   (`@Body(BulkGradesArrayPipe)`,
 *                    `@Query('counterKey', new ParseEnumPipe(QuotaCounterKey))`,
 *                    `@Query('limit', new DefaultValuePipe(50), ParseIntPipe)`)
 *   COERCED_SCALAR  a named binding whose type is a primitive Nest's
 *                   transformPrimitive coerces — 239 `@Query('status') s?:
 *                   string` sites. DELIBERATELY OUT OF SCOPE, see below.
 *   FILE_UPLOAD     the request body is carried by @UploadedFile(s), not @Body
 *
 * WHAT THIS DOES NOT COVER, stated plainly:
 *   - Whether a DTO's constraints are ADEQUATE. One `@IsString()` satisfies
 *     this scanner; bounds are check-dto-column-bounds.mjs's job.
 *   - Whether a free-form Json column (`metadata`, `trigger_config`, provider
 *     `config`) SHOULD be free-form. That is a judgement about the column's
 *     contract and belongs in review, not in a gate.
 *   - Unbounded numeric query params (`@Query('limit') limit = 100`). Their
 *     metatype IS Number and transformPrimitive does coerce them, so they are
 *     bound; that they carry no maximum is a bounds question, not a binding one.
 *   - @Param / @Headers named bindings (0 keyless sites today; named ones are
 *     route tokens, same coercion story as COERCED_SCALAR).
 */
import ts from 'typescript';
import { EMPTY_DTO_DECLARATION, isDeclaredEmptyDto } from './declared-empty-dto.mjs';
import path from 'node:path';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import {
  compareScalarDebt,
  updateShrinkOnlyRatchet,
} from './shrink-only-ratchet.mjs';

const BASELINE = 'scripts/.endpoint-dto-binding-baseline';
const SPEC = 'backend/openapi.json';

/** Non-vacuity floors (INV-VERIFY-002). Measured 2026-08-23, set just under. */
const FLOORS = {
  controllerFiles: 420, // today 441
  handlers: 1600, // today 1694
  bindings: 950, // today 1057
  keylessBindings: 700, // today 766
  specWriteOps: 600, // today 693
  joinedOperations: 1500, // today 1687 — every spec operation joins an AST handler
};

const HTTP_METHOD_DECORATORS = new Set([
  'Get', 'Post', 'Put', 'Patch', 'Delete', 'All', 'Options', 'Head', 'Sse',
]);
const MAPPED_TYPES = new Set(['PartialType', 'PickType', 'OmitType', 'IntersectionType']);
/**
 * Metatypes NestJS's ValidationPipe refuses to validate (its `toValidate`
 * built-in list) plus the type nodes that erase to them.
 */
const UNVALIDATABLE_TYPE_NAMES = new Set([
  'any', 'unknown', 'object', 'Object', 'Record', 'Buffer', 'Date', 'Array',
  'Function', 'Promise', 'Map', 'Set', 'JSON', 'FormData', 'Express',
]);
/** Primitives Nest's transformPrimitive coerces for a NAMED binding. */
const COERCIBLE_PRIMITIVES = new Set([
  ts.SyntaxKind.StringKeyword,
  ts.SyntaxKind.NumberKeyword,
  ts.SyntaxKind.BooleanKeyword,
]);
/** Pipes that actually reject bad input. DefaultValuePipe alone does NOT. */
const VALIDATING_PIPES = new Set([
  'ValidationPipe', 'ParseArrayPipe', 'ParseEnumPipe', 'ParseUUIDPipe',
  'ParseIntPipe', 'ParseBoolPipe', 'ParseFloatPipe', 'ParseDatePipe',
  'ParseFilePipe', 'ParseJsonPipe',
]);

// ---------------------------------------------------------------------------
// Small AST helpers
// ---------------------------------------------------------------------------

function decoratorCall(decorator) {
  const expression = decorator.expression;
  if (!ts.isCallExpression(expression)) return null;
  const callee = expression.expression;
  return {
    name: ts.isIdentifier(callee)
      ? callee.text
      : ts.isPropertyAccessExpression(callee)
        ? callee.name.text
        : '',
    args: expression.arguments,
  };
}

function decoratorsOf(node) {
  return (ts.getDecorators(node) ?? []).map(decoratorCall).filter(Boolean);
}

function isControllerClass(node) {
  return ts.isClassDeclaration(node) && decoratorsOf(node).some((d) => d.name === 'Controller');
}

/** Root identifier of a type node, or null when the shape has no name. */
function typeRootName(typeNode) {
  if (!typeNode) return null;
  if (ts.isTypeReferenceNode(typeNode)) {
    const name = typeNode.typeName;
    return ts.isIdentifier(name) ? name.text : name.right.text;
  }
  return null;
}

/**
 * `import type { X }` / `import { type X }` erase the runtime binding, so
 * emitDecoratorMetadata writes `Object` and the ValidationPipe skips it. The
 * declaration still LOOKS correct, which is what makes this worth a check.
 */
function typeOnlyImportNames(sourceFile) {
  const names = new Set();
  for (const statement of sourceFile.statements) {
    if (!ts.isImportDeclaration(statement) || !statement.importClause) continue;
    const clause = statement.importClause;
    const bindings = clause.namedBindings;
    if (!bindings || !ts.isNamedImports(bindings)) continue;
    for (const element of bindings.elements) {
      if (clause.isTypeOnly || element.isTypeOnly) names.add(element.name.text);
    }
  }
  return names;
}

/**
 * `import * as dtos from './x.dto'` keeps the runtime binding: for a parameter
 * typed `dtos.FooDto`, emitDecoratorMetadata writes the class, so the
 * ValidationPipe validates it. `import type * as dtos` erases it exactly as
 * `import type { X }` does. Any other qualifier (an enum, an object, a
 * TypeScript namespace) names no validatable class.
 */
export function namespaceImportNames(sourceFile) {
  const value = new Set();
  const typeOnly = new Set();
  for (const statement of sourceFile.statements) {
    if (!ts.isImportDeclaration(statement) || !statement.importClause) continue;
    const clause = statement.importClause;
    const bindings = clause.namedBindings;
    if (!bindings || !ts.isNamespaceImport(bindings)) continue;
    (clause.isTypeOnly ? typeOnly : value).add(bindings.name.text);
  }
  return { value, typeOnly };
}

// ---------------------------------------------------------------------------
// class-validator metadata resolution (mirrors check-controller-dto-bindings)
// ---------------------------------------------------------------------------

function classValidatorImports(sourceFile) {
  const identifiers = new Set();
  const namespaces = new Set();
  for (const statement of sourceFile.statements) {
    if (
      !ts.isImportDeclaration(statement) ||
      !ts.isStringLiteral(statement.moduleSpecifier) ||
      statement.moduleSpecifier.text !== 'class-validator'
    ) continue;
    const bindings = statement.importClause?.namedBindings;
    if (!bindings) continue;
    if (ts.isNamespaceImport(bindings)) namespaces.add(bindings.name.text);
    else for (const element of bindings.elements) identifiers.add(element.name.text);
  }
  return { identifiers, namespaces };
}

function propertyHasValidator(property, imports) {
  for (const decorator of ts.getDecorators(property) ?? []) {
    let expression = decorator.expression;
    if (ts.isCallExpression(expression)) expression = expression.expression;
    if (ts.isIdentifier(expression) && imports.identifiers.has(expression.text)) return true;
    if (
      ts.isPropertyAccessExpression(expression) &&
      ts.isIdentifier(expression.expression) &&
      imports.namespaces.has(expression.expression.text)
    ) return true;
  }
  return false;
}

function symbolClass(symbol, checker) {
  if (!symbol) return null;
  const resolved = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
  return resolved.declarations?.find((d) => ts.isClassDeclaration(d)) ?? null;
}

function mappedTypeCarriesValidation(expression, checker, seen) {
  if (!ts.isCallExpression(expression)) return false;
  const callee = expression.expression;
  const name = ts.isIdentifier(callee)
    ? callee.text
    : ts.isPropertyAccessExpression(callee)
      ? callee.name.text
      : '';
  if (!MAPPED_TYPES.has(name)) return false;
  return expression.arguments.some((argument) => {
    if (ts.isCallExpression(argument)) return mappedTypeCarriesValidation(argument, checker, seen);
    const base = symbolClass(checker.getSymbolAtLocation(argument), checker);
    return Boolean(base && validatedClass(base, checker, seen));
  });
}

/**
 * True when the class, an ancestor, or a mapped-type source carries at least
 * one class-validator decorator. The heritage walk is load-bearing: two DTOs
 * here (FinancePaginationQueryDto, PlatformPaginationQueryDto) re-declare
 * `limit = 100` WITHOUT decorators and inherit the constraints up the prototype
 * chain — exactly as class-validator resolves them. A scanner without this walk
 * reports both as defects on day one.
 */
export function validatedClass(declaration, checker, seen = new Set()) {
  if (seen.has(declaration)) return false;
  seen.add(declaration);
  if (isDeclaredEmptyDto(declaration)) return true;
  const imports = classValidatorImports(declaration.getSourceFile());
  if (declaration.members.some((m) => ts.isPropertyDeclaration(m) && propertyHasValidator(m, imports))) {
    return true;
  }
  for (const clause of declaration.heritageClauses ?? []) {
    if (clause.token !== ts.SyntaxKind.ExtendsKeyword) continue;
    for (const type of clause.types) {
      if (ts.isCallExpression(type.expression)) {
        if (mappedTypeCarriesValidation(type.expression, checker, seen)) return true;
      } else {
        const base = symbolClass(checker.getSymbolAtLocation(type.expression), checker);
        if (base && validatedClass(base, checker, seen)) return true;
      }
    }
  }
  return false;
}

/** A pipe argument counts only when it rejects bad input. */
function pipeIsValidating(argument, checker) {
  let expression = argument;
  if (ts.isNewExpression(expression)) expression = expression.expression;
  const name = ts.isIdentifier(expression)
    ? expression.text
    : ts.isPropertyAccessExpression(expression)
      ? expression.name.text
      : '';
  if (!name) return false;
  if (VALIDATING_PIPES.has(name)) return true;
  // A project pipe qualifies by extending one — BulkGradesArrayPipe,
  // BulkAttendanceEntriesArrayPipe and BulkTimetableEntriesArrayPipe all
  // `extends ParseArrayPipe` and are how bulk bodies are validated here.
  if (!checker) return false;
  const declaration = symbolClass(checker.getSymbolAtLocation(expression), checker);
  if (!declaration) return false;
  for (const clause of declaration.heritageClauses ?? []) {
    if (clause.token !== ts.SyntaxKind.ExtendsKeyword) continue;
    for (const type of clause.types) {
      if (pipeIsValidating(type.expression, checker)) return true;
    }
  }
  return false;
}

// ---------------------------------------------------------------------------
// Per-parameter verdict
// ---------------------------------------------------------------------------

/**
 * @returns {[verdict:string, why:string]}
 */
/**
 * Is the RESOLVED type one Nest's transformPrimitive coerces?
 *
 * Syntax alone is not enough here. `@Query('id') id: TenantId` where
 * `type TenantId = string` is an ordinary string binding, and calling it a
 * lying type would be a false positive; `@Query('s') s: Status` where Status is
 * a string enum is NOT, because the metatype is still String and nothing
 * enforces the member set. Only the checker can tell those two apart, so the
 * syntax test below is the fallback used by the self-test's fixture sources.
 */
function resolvesToCoercedPrimitive(parameter, checker) {
  if (!checker || !parameter) return null;
  const type = checker.getTypeAtLocation(parameter);
  if (!type) return null;
  const parts = type.isUnion?.() ? type.types : [type];
  const LITERAL =
    ts.TypeFlags.StringLiteral | ts.TypeFlags.NumberLiteral | ts.TypeFlags.EnumLiteral;
  const PRIMITIVE =
    ts.TypeFlags.String |
    ts.TypeFlags.Number |
    ts.TypeFlags.Boolean |
    ts.TypeFlags.BooleanLiteral |
    ts.TypeFlags.Undefined |
    ts.TypeFlags.Null;
  return parts.every((part) => !(part.flags & LITERAL) && Boolean(part.flags & PRIMITIVE));
}

export function classifyBinding({ decorator, typeNode, typeOnlyNames, checker, parameter }) {
  const { name, args } = decorator;
  const keyed = args.length > 0 && ts.isStringLiteral(args[0]);
  const pipeArgs = args.slice(keyed ? 1 : 0);

  if (pipeArgs.length > 0) {
    return pipeArgs.some((argument) => pipeIsValidating(argument, checker))
      ? ['PIPED', 'a validating pipe is bound to the parameter']
      : ['UNKNOWN_PIPE', `pipe argument does not validate: ${pipeArgs.map((a) => a.getText()).join(', ')}`];
  }

  if (keyed) {
    if (name === 'Body') {
      return ['RAW_KEY_BODY', `@Body('${args[0].text}') is never validated — no metatype, no pipe`];
    }
    // Named @Query: Nest coerces a primitive metatype and nothing else.
    const resolved = resolvesToCoercedPrimitive(parameter, checker);
    if (resolved === true) {
      return ['COERCED_SCALAR', 'resolved primitive metatype, coerced by transformPrimitive'];
    }
    if (resolved === false) {
      return [
        'LYING_TYPE',
        `declared \`${typeNode ? typeNode.getText() : checker.typeToString(checker.getTypeAtLocation(parameter))}\` but nothing enforces it — the metatype is String`,
      ];
    }
    if (!typeNode) return ['COERCED_SCALAR', 'inferred primitive metatype, coerced by transformPrimitive'];
    let node = typeNode;
    if (ts.isUnionTypeNode(node)) {
      const members = node.types.filter((t) => t.kind !== ts.SyntaxKind.UndefinedKeyword);
      if (members.every((t) => COERCIBLE_PRIMITIVES.has(t.kind))) {
        return ['COERCED_SCALAR', 'primitive metatype, coerced by transformPrimitive'];
      }
      return [
        'LYING_TYPE',
        `declared \`${node.getText()}\` but nothing enforces it — the metatype is String`,
      ];
    }
    if (COERCIBLE_PRIMITIVES.has(node.kind)) {
      return ['COERCED_SCALAR', 'primitive metatype, coerced by transformPrimitive'];
    }
    return [
      'LYING_TYPE',
      `declared \`${node.getText()}\` but nothing enforces it — the metatype is not validated`,
    ];
  }

  // Keyless whole-object binding.
  if (!typeNode) return ['NO_METATYPE', `@${name}() has no declared type`];
  const rootName = typeRootName(typeNode);
  if (rootName && typeOnlyNames.has(rootName)) {
    return [
      'ERASED',
      `${rootName} is imported with \`import type\`, so design:paramtypes emits Object`,
    ];
  }
  // `dtos.FooDto` is a validatable reference only through a value namespace import of this file.
  let className = ts.isTypeReferenceNode(typeNode) && ts.isIdentifier(typeNode.typeName) ? typeNode.typeName : null;
  if (
    ts.isTypeReferenceNode(typeNode) &&
    ts.isQualifiedName(typeNode.typeName) &&
    ts.isIdentifier(typeNode.typeName.left)
  ) {
    const qualifier = typeNode.typeName.left.text;
    const namespaces = namespaceImportNames(typeNode.getSourceFile());
    if (namespaces.typeOnly.has(qualifier)) {
      return [
        'ERASED',
        `${qualifier} is imported with \`import type * as\`, so design:paramtypes emits Object`,
      ];
    }
    if (namespaces.value.has(qualifier)) className = typeNode.typeName.right;
  }
  if (
    !ts.isTypeReferenceNode(typeNode) ||
    !className ||
    typeNode.typeArguments?.length ||
    UNVALIDATABLE_TYPE_NAMES.has(className.text)
  ) {
    return ['NO_METATYPE', `@${name}() uses ${typeNode.getText()}, which has no validatable metatype`];
  }
  const declaration = checker
    ? symbolClass(checker.getSymbolAtLocation(className), checker)
    : null;
  if (!checker) return ['DTO', 'syntax-only mode: type is a plain named reference'];
  if (!declaration) {
    return ['NO_METATYPE', `${typeNode.getText()} is not a class (an interface or alias erases at runtime)`];
  }
  return validatedClass(declaration, checker)
    ? ['DTO', `${declaration.name?.text ?? 'class'} carries class-validator metadata`]
    : ['NO_VALIDATORS', `${declaration.name?.text ?? 'class'} has no class-validator metadata`];
}

const VIOLATION_VERDICTS = new Set([
  'NO_METATYPE', 'NO_VALIDATORS', 'ERASED', 'LYING_TYPE', 'RAW_KEY_BODY', 'UNKNOWN_PIPE',
]);

// ---------------------------------------------------------------------------
// Pipeline integrity — the premise every keyless binding rests on
// ---------------------------------------------------------------------------

const REQUIRED_GLOBAL_PIPE_OPTIONS = ['whitelist', 'forbidNonWhitelisted', 'transform'];

function optionsFromLiteral(argument) {
  const options = new Map();
  if (argument && ts.isObjectLiteralExpression(argument)) {
    for (const property of argument.properties) {
      if (!ts.isPropertyAssignment(property) || !property.name) continue;
      const key = ts.isIdentifier(property.name) || ts.isStringLiteral(property.name)
        ? property.name.text
        : null;
      if (key) options.set(key, property.initializer.kind === ts.SyntaxKind.TrueKeyword);
    }
  }
  return options;
}

/**
 * `class X extends ValidationPipe` whose constructor calls `super(OPTIONS)`:
 * the options are read from the object literal OPTIONS names in the same file
 * (or an inline literal). A subclass whose options cannot be read this way is
 * not returned, so `new X()` is not a registration and the floor still fails.
 */
export function validationPipeSubclassesIn(sourceFile) {
  const constants = new Map();
  for (const statement of sourceFile.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (ts.isIdentifier(declaration.name) && declaration.initializer &&
          ts.isObjectLiteralExpression(declaration.initializer)) {
        constants.set(declaration.name.text, declaration.initializer);
      }
    }
  }
  const subclasses = new Map();
  for (const statement of sourceFile.statements) {
    if (!ts.isClassDeclaration(statement) || !statement.name) continue;
    const extendsPipe = (statement.heritageClauses ?? []).some(
      (clause) => clause.token === ts.SyntaxKind.ExtendsKeyword &&
        clause.types.some((type) => ts.isIdentifier(type.expression) && type.expression.text === 'ValidationPipe'),
    );
    if (!extendsPipe) continue;
    const constructor = statement.members.find((member) => ts.isConstructorDeclaration(member));
    if (!constructor?.body) continue;
    for (const bodyStatement of constructor.body.statements) {
      if (!ts.isExpressionStatement(bodyStatement)) continue;
      const call = bodyStatement.expression;
      if (!ts.isCallExpression(call) || call.expression.kind !== ts.SyntaxKind.SuperKeyword) continue;
      const argument = call.arguments[0];
      const literal = argument && ts.isIdentifier(argument) ? constants.get(argument.text) : argument;
      if (literal && ts.isObjectLiteralExpression(literal)) {
        subclasses.set(statement.name.text, optionsFromLiteral(literal));
      }
    }
  }
  return subclasses;
}

function validationPipeOptions(expression, subclasses = new Map()) {
  if (!ts.isNewExpression(expression)) return null;
  const callee = expression.expression;
  const name = ts.isIdentifier(callee) ? callee.text : '';
  if (name === 'ValidationPipe') return optionsFromLiteral(expression.arguments?.[0]);
  // A subclass constructed with arguments may override its own options; only
  // the argument-free form is judged by the options its constructor fixes.
  if (subclasses.has(name) && (expression.arguments?.length ?? 0) === 0) {
    return subclasses.get(name);
  }
  return null;
}

/** Syntax-only, so the self-test can drive it with fixture source. */
export function globalPipeFindingsIn(sourceFile, subclasses = new Map()) {
  const findings = [];
  let registrations = 0;
  function visit(node) {
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === 'useGlobalPipes'
    ) {
      for (const argument of node.arguments) {
        const options = validationPipeOptions(argument, subclasses);
        if (!options) continue;
        registrations += 1;
        const missing = REQUIRED_GLOBAL_PIPE_OPTIONS.filter((key) => options.get(key) !== true);
        if (missing.length) {
          findings.push({
            verdict: 'GLOBAL_PIPE',
            line: sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1,
            why: `global ValidationPipe is missing ${missing.map((k) => `${k}: true`).join(', ')} — every keyless DTO binding stops being enforced`,
          });
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(sourceFile);
  return { findings, registrations };
}

/** `@UsePipes(new ValidationPipe({...}))` silently overrides the global one. */
export function pipeOverrideFindingsIn(sourceFile) {
  const findings = [];
  function inspect(node) {
    for (const decorator of decoratorsOf(node)) {
      if (decorator.name !== 'UsePipes') continue;
      for (const argument of decorator.args) {
        const options = validationPipeOptions(argument);
        if (!options) continue;
        const missing = REQUIRED_GLOBAL_PIPE_OPTIONS.filter((key) => options.get(key) !== true);
        if (missing.length) {
          findings.push({
            verdict: 'PIPE_OVERRIDE',
            line: sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1,
            why: `@UsePipes overrides the global pipe and drops ${missing.map((k) => `${k}: true`).join(', ')}`,
          });
        }
      }
    }
  }
  function visit(node) {
    if (ts.isClassDeclaration(node) || ts.isMethodDeclaration(node)) inspect(node);
    ts.forEachChild(node, visit);
  }
  visit(sourceFile);
  return findings;
}

// ---------------------------------------------------------------------------
// Published contract half — backend/openapi.json, joined on operationId
// ---------------------------------------------------------------------------

const WRITE_METHODS = new Set(['post', 'put', 'patch']);

/** A body schema that names a DTO, rather than accepting anything. */
export function schemaNamesAContract(schema) {
  if (!schema || typeof schema !== 'object') return false;
  if (typeof schema.$ref === 'string') return true;
  for (const key of ['oneOf', 'anyOf', 'allOf']) {
    const members = schema[key];
    if (Array.isArray(members) && members.length > 0 && members.every(schemaNamesAContract)) return true;
  }
  if (schema.type === 'array') return schemaNamesAContract(schema.items);
  // A multipart upload publishes its binary parts inline; there is no DTO to
  // $ref because the payload never reaches class-validator at all.
  if (schema.type === 'object' && schema.properties) {
    const properties = Object.values(schema.properties);
    if (properties.length > 0 && properties.every((p) => p && p.format === 'binary')) return true;
  }
  return false;
}

function readSpecOperations() {
  if (!existsSync(SPEC)) {
    console.error(`FAIL: ${SPEC} is missing — regenerate it with \`cd backend && npm run swagger:export\``);
    process.exit(2);
  }
  let document;
  try {
    document = JSON.parse(readFileSync(SPEC, 'utf8'));
  } catch (error) {
    console.error(`FAIL: ${SPEC} is not valid JSON: ${error.message}`);
    process.exit(2);
  }
  const operations = new Map();
  let writeOps = 0;
  for (const [route, methods] of Object.entries(document.paths ?? {})) {
    for (const [method, operation] of Object.entries(methods)) {
      if (!operation || typeof operation !== 'object' || !operation.operationId) continue;
      const isWrite = WRITE_METHODS.has(method.toLowerCase());
      if (isWrite) writeOps += 1;
      operations.set(operation.operationId, {
        route,
        method: method.toUpperCase(),
        isWrite,
        requestBody: operation.requestBody ?? null,
      });
    }
  }
  return { operations, writeOps };
}

// ---------------------------------------------------------------------------
// Live scan
// ---------------------------------------------------------------------------

function backendProgram() {
  const configPath = ts.findConfigFile('backend', ts.sys.fileExists, 'tsconfig.json');
  if (!configPath) throw new Error('backend/tsconfig.json was not found');
  const raw = ts.readConfigFile(configPath, ts.sys.readFile);
  if (raw.error) throw new Error(ts.flattenDiagnosticMessageText(raw.error.messageText, '\n'));
  const parsed = ts.parseJsonConfigFileContent(raw.config, ts.sys, 'backend');
  if (parsed.errors.length) {
    throw new Error(parsed.errors.map((e) => ts.flattenDiagnosticMessageText(e.messageText, '\n')).join('; '));
  }
  return ts.createProgram(parsed.fileNames, parsed.options);
}

/**
 * Every backend source that DECLARES a controller, found by the decorator
 * rather than by the filename.
 *
 * Two traps are closed here, both of which a naming filter walks straight into:
 *   - Resolve the path FIRST. tsconfig `fileNames` stay relative while imported
 *     files come back absolute, so a substring test on `/backend/src/` silently
 *     drops every root-level controller (blind spot 1 in the header).
 *   - Do not require a `.controller.ts` suffix. `backend/src/events/
 *     events.gateway.ts` carries a real `@Controller('events')` with a
 *     `@Query('token')` JWT parameter on a @Public() SSE route, and no
 *     suffix-based scan has ever opened it.
 */
function controllerSources(program) {
  const root = path.resolve('backend', 'src') + path.sep;
  return program
    .getSourceFiles()
    .filter((file) => {
      const resolved = path.resolve(file.fileName);
      if (!resolved.startsWith(root) || !resolved.endsWith('.ts')) return false;
      if (
        resolved.endsWith('.spec.ts') ||
        resolved.endsWith('.repo-contract.test.ts') ||
        resolved.endsWith('.d.ts')
      ) return false;
      return file.statements.some(isControllerClass);
    })
    .sort((a, b) => a.fileName.localeCompare(b.fileName));
}

function relative(file) {
  return path.relative(process.cwd(), path.resolve(file.fileName)).replaceAll('\\', '/');
}

function scanControllers(program, checker) {
  const findings = [];
  const counts = { controllerFiles: 0, controllers: 0, handlers: 0, bindings: 0, keylessBindings: 0 };
  const verdicts = new Map();
  const handlers = new Map();
  const sources = controllerSources(program);
  counts.controllerFiles = sources.length;

  for (const sourceFile of sources) {
    const where = relative(sourceFile);
    const typeOnlyNames = typeOnlyImportNames(sourceFile);
    findings.push(
      ...pipeOverrideFindingsIn(sourceFile).map((f) => ({ ...f, file: where })),
    );

    for (const statement of sourceFile.statements) {
      if (!isControllerClass(statement) || !statement.name) continue;
      counts.controllers += 1;
      for (const member of statement.members) {
        if (!ts.isMethodDeclaration(member) || !member.name) continue;
        if (!decoratorsOf(member).some((d) => HTTP_METHOD_DECORATORS.has(d.name))) continue;
        counts.handlers += 1;

        let bindsBody = false;
        let bindsUpload = false;
        for (const parameter of member.parameters) {
          for (const decorator of decoratorsOf(parameter)) {
            if (decorator.name === 'UploadedFile' || decorator.name === 'UploadedFiles') {
              bindsUpload = true;
              continue;
            }
            if (decorator.name !== 'Body' && decorator.name !== 'Query') continue;
            if (decorator.name === 'Body') bindsBody = true;
            counts.bindings += 1;
            if (decorator.args.length === 0) counts.keylessBindings += 1;

            const [verdict, why] = classifyBinding({
              decorator,
              typeNode: parameter.type,
              typeOnlyNames,
              checker,
              parameter,
            });
            verdicts.set(verdict, (verdicts.get(verdict) ?? 0) + 1);
            if (VIOLATION_VERDICTS.has(verdict)) {
              findings.push({
                verdict,
                file: where,
                line: sourceFile.getLineAndCharacterOfPosition(parameter.getStart(sourceFile)).line + 1,
                why: `@${decorator.name} — ${why}`,
              });
            }
          }
        }

        handlers.set(`${statement.name.text}_${member.name.getText(sourceFile)}`, {
          file: where,
          line: sourceFile.getLineAndCharacterOfPosition(member.getStart(sourceFile)).line + 1,
          bindsBody,
          bindsUpload,
        });
      }
    }
  }
  return { findings, counts, verdicts, handlers };
}

function scanGlobalPipe(program) {
  const findings = [];
  let registrations = 0;
  const root = path.resolve('backend', 'src') + path.sep;
  const productFiles = program.getSourceFiles().filter((sourceFile) => {
    const resolved = path.resolve(sourceFile.fileName);
    return resolved.startsWith(root) && resolved.endsWith('.ts') &&
      !resolved.endsWith('.spec.ts') && !resolved.endsWith('.repo-contract.test.ts') &&
      !resolved.endsWith('.d.ts');
  });
  const subclasses = new Map();
  for (const sourceFile of productFiles) {
    for (const [name, options] of validationPipeSubclassesIn(sourceFile)) subclasses.set(name, options);
  }
  for (const sourceFile of productFiles) {
    const result = globalPipeFindingsIn(sourceFile, subclasses);
    registrations += result.registrations;
    findings.push(...result.findings.map((f) => ({ ...f, file: relative(sourceFile) })));
  }
  return { findings, registrations };
}

/**
 * Pure so the self-test can drive it: what the published contract says about a
 * request body, against what the handler actually reads.
 */
export function contractFindings(operations, handlers) {
  const findings = [];
  let joined = 0;
  for (const [operationId, operation] of operations) {
    const handler = handlers.get(operationId);
    if (!handler) continue; // spec staleness is the openapi-freshness gate's job
    joined += 1;
    if (handler.bindsBody && !operation.requestBody) {
      findings.push({
        verdict: 'UNPUBLISHED_BODY',
        file: handler.file,
        line: handler.line,
        why: `${operation.method} ${operation.route} reads a @Body but publishes no requestBody — every generated client omits it`,
      });
      continue;
    }
    if (!operation.requestBody) continue;
    if (!handler.bindsBody && !handler.bindsUpload) {
      findings.push({
        verdict: 'PHANTOM_BODY',
        file: handler.file,
        line: handler.line,
        why: `${operation.method} ${operation.route} publishes a requestBody the handler never reads`,
      });
      continue;
    }
    const content = operation.requestBody.content ?? {};
    for (const [mediaType, media] of Object.entries(content)) {
      if (!schemaNamesAContract(media?.schema)) {
        findings.push({
          verdict: 'FREEFORM_SCHEMA',
          file: handler.file,
          line: handler.line,
          why: `${operation.method} ${operation.route} publishes a free-form ${mediaType} body (${JSON.stringify(media?.schema ?? null).slice(0, 120)})`,
        });
      }
    }
  }
  return { findings, joined };
}

function scanContract(handlers) {
  const { operations, writeOps } = readSpecOperations();
  const { findings, joined } = contractFindings(operations, handlers);
  return { findings, writeOps, joined };
}

// ---------------------------------------------------------------------------
// Baseline
// ---------------------------------------------------------------------------

/**
 * Scalar baselines in this repo carry reviewed provenance comments. A parser
 * that demands digits-only makes that convention unreadable; one that shrugs
 * makes the baseline unbounded. Exactly one numeric record must remain.
 */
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
// Self-test — the detector must be shown saying both YES and NO
// ---------------------------------------------------------------------------

function fixture(source) {
  return ts.createSourceFile('fixture.ts', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
}

/** Drive classifyBinding over one fixture parameter, syntax-only (no checker). */
function classifyFixture(source) {
  const file = fixture(source);
  const typeOnlyNames = typeOnlyImportNames(file);
  const results = [];
  function visit(node) {
    if (ts.isParameter(node)) {
      for (const decorator of decoratorsOf(node)) {
        if (decorator.name !== 'Body' && decorator.name !== 'Query') continue;
        results.push(
          classifyBinding({ decorator, typeNode: node.type, typeOnlyNames, checker: null })[0],
        );
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(file);
  return results;
}

export function selftest() {
  const failures = [];
  const bindingCases = [
    ['keyless class binding is accepted', 'class C { m(@Body() d: CreateThingDto) {} }', ['DTO']],
    ['Record has no metatype', 'class C { m(@Body() b: Record<string, unknown>) {} }', ['NO_METATYPE']],
    ['any has no metatype', 'class C { m(@Body() b: any) {} }', ['NO_METATYPE']],
    ['inline literal has no metatype', 'class C { m(@Body() b: { id: string }) {} }', ['NO_METATYPE']],
    ['bare array has no metatype', 'class C { m(@Body() b: CreateThingDto[]) {} }', ['NO_METATYPE']],
    ['generic reference has no metatype', 'class C { m(@Query() q: Partial<ListDto>) {} }', ['NO_METATYPE']],
    ['untyped keyless binding', 'class C { m(@Body() b) {} }', ['NO_METATYPE']],
    [
      'import type erases the metatype',
      "import type { CreateThingDto } from './dto';\nclass C { m(@Body() d: CreateThingDto) {} }",
      ['ERASED'],
    ],
    [
      'inline type modifier erases the metatype',
      "import { type CreateThingDto } from './dto';\nclass C { m(@Body() d: CreateThingDto) {} }",
      ['ERASED'],
    ],
    [
      'value import keeps the metatype',
      "import { CreateThingDto } from './dto';\nclass C { m(@Body() d: CreateThingDto) {} }",
      ['DTO'],
    ],
    [
      'a value namespace import keeps the metatype',
      "import * as dtos from './dto';\nclass C { m(@Body() d: dtos.CreateThingDto) {} }",
      ['DTO'],
    ],
    [
      'a type-only namespace import erases the metatype',
      "import type * as dtos from './dto';\nclass C { m(@Body() d: dtos.CreateThingDto) {} }",
      ['ERASED'],
    ],
    [
      'a qualifier that is not a namespace import has no metatype',
      "import { dtos } from './dto';\nclass C { m(@Body() d: dtos.CreateThingDto) {} }",
      ['NO_METATYPE'],
    ],
    [
      'an unimported qualifier has no metatype',
      'class C { m(@Body() d: dtos.CreateThingDto) {} }',
      ['NO_METATYPE'],
    ],
    [
      'a namespace-qualified generic has no metatype',
      "import * as dtos from './dto';\nclass C { m(@Query() q: dtos.Page<dtos.ListDto>) {} }",
      ['NO_METATYPE'],
    ],
    ["@Body('key') is never validated", "class C { m(@Body('id') id: string) {} }", ['RAW_KEY_BODY']],
    ["named scalar @Query is out of scope", "class C { m(@Query('status') s?: string) {} }", ['COERCED_SCALAR']],
    ['named optional primitive union is out of scope', "class C { m(@Query('n') n?: number) {} }", ['COERCED_SCALAR']],
    ['untyped named query is out of scope', "class C { m(@Query('limit') limit = 50) {} }", ['COERCED_SCALAR']],
    [
      'named union-literal query is a lying type',
      "class C { m(@Query('t') t?: 'student' | 'staff') {} }",
      ['LYING_TYPE'],
    ],
    [
      'named enum query without a pipe is a lying type',
      "class C { m(@Query('k') k: QuotaCounterKey) {} }",
      ['LYING_TYPE'],
    ],
    [
      'named query with a validating pipe is accepted',
      "class C { m(@Query('k', new ParseEnumPipe(QuotaCounterKey)) k: QuotaCounterKey) {} }",
      ['PIPED'],
    ],
    [
      'DefaultValuePipe plus ParseIntPipe is accepted',
      "class C { m(@Query('limit', new DefaultValuePipe(50), ParseIntPipe) limit = 50) {} }",
      ['PIPED'],
    ],
    [
      'DefaultValuePipe alone does not validate',
      "class C { m(@Query('limit', new DefaultValuePipe(50)) limit = 50) {} }",
      ['UNKNOWN_PIPE'],
    ],
    [
      'a known ParseArrayPipe on a bulk body is accepted',
      'class C { m(@Body(new ParseArrayPipe({ items: CreateGradeDto })) d: CreateGradeDto[]) {} }',
      ['PIPED'],
    ],
    [
      'an unrecognised pipe on a bulk body is reported',
      'class C { m(@Body(TrimStringsPipe) d: CreateGradeDto[]) {} }',
      ['UNKNOWN_PIPE'],
    ],
    [
      'two parameters are classified independently',
      "class C { m(@Body() d: CreateThingDto, @Body('x') x: string) {} }",
      ['DTO', 'RAW_KEY_BODY'],
    ],
  ];
  const emptyDtoCases = [
    ['a declared accepts-no-keys DTO is validated', `/** ${EMPTY_DTO_DECLARATION}. */\nexport class Q {}`, true],
    ['an undeclared empty DTO is not validated', '/** Query. */\nexport class Q {}', false],
    ['the declaration does not excuse an unvalidated field', `/** ${EMPTY_DTO_DECLARATION}. */\nexport class Q { path?: string; }`, false],
  ];
  for (const [name, source, want] of emptyDtoCases) {
    const file = ts.createSourceFile('q.ts', source, ts.ScriptTarget.Latest, true);
    const got = validatedClass(file.statements.find(ts.isClassDeclaration), null);
    if (got !== want) failures.push(`${name}: expected ${want}, got ${got}`);
  }
  for (const [name, source, want] of bindingCases) {
    const got = classifyFixture(source);
    if (JSON.stringify(got) !== JSON.stringify(want)) {
      failures.push(`${name}: expected ${JSON.stringify(want)}, got ${JSON.stringify(got)}`);
    }
  }

  const pipeCases = [
    [
      'a complete global pipe is accepted',
      'app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));',
      0, 1,
    ],
    [
      'dropping whitelist disarms every binding',
      'app.useGlobalPipes(new ValidationPipe({ forbidNonWhitelisted: true, transform: true }));',
      1, 1,
    ],
    [
      'whitelist: false is not whitelist: true',
      'app.useGlobalPipes(new ValidationPipe({ whitelist: false, forbidNonWhitelisted: true, transform: true }));',
      1, 1,
    ],
    ['an options-free pipe defaults to no whitelist', 'app.useGlobalPipes(new ValidationPipe());', 1, 1],
    ['no registration at all is not a finding here, it is a floor breach', 'app.setGlobalPrefix("api/v1");', 0, 0],
  ];
  const subclassBase = 'const OPTS = { whitelist: true, forbidNonWhitelisted: true, transform: true };\n' +
    'class P extends ValidationPipe { constructor() { super(OPTS); } }\n';
  pipeCases.push(
    ['a subclass is judged by the options its constructor fixes', subclassBase + 'app.useGlobalPipes(new P());', 0, 1],
    [
      'a subclass that drops whitelist is reported',
      'const OPTS = { forbidNonWhitelisted: true, transform: true };\nclass P extends ValidationPipe { constructor() { super(OPTS); } }\napp.useGlobalPipes(new P());',
      1, 1,
    ],
    ['a subclass constructed with arguments is not a registration', subclassBase + 'app.useGlobalPipes(new P({ whitelist: false }));', 0, 0],
    ['an unrelated class is not a registration', 'class Q { constructor() {} }\napp.useGlobalPipes(new Q());', 0, 0],
  );
  for (const [name, source, wantFindings, wantRegistrations] of pipeCases) {
    const fixtureSource = fixture(source);
    const { findings, registrations } = globalPipeFindingsIn(fixtureSource, validationPipeSubclassesIn(fixtureSource));
    if (findings.length !== wantFindings || registrations !== wantRegistrations) {
      failures.push(
        `${name}: expected ${wantFindings} finding(s)/${wantRegistrations} registration(s), got ${findings.length}/${registrations}`,
      );
    }
  }

  const overrideCases = [
    ['a weakened @UsePipes is reported', 'class C { @Post() @UsePipes(new ValidationPipe({ whitelist: false })) m() {} }', 1],
    ['a faithful @UsePipes is accepted', 'class C { @Post() @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })) m() {} }', 0],
    ['a non-validation pipe is not this rule', 'class C { @Post() @UsePipes(TrimPipe) m() {} }', 0],
  ];
  for (const [name, source, want] of overrideCases) {
    const got = pipeOverrideFindingsIn(fixture(source)).length;
    if (got !== want) failures.push(`${name}: expected ${want}, got ${got}`);
  }

  const schemaCases = [
    ['a $ref names a contract', { $ref: '#/components/schemas/CreateThingDto' }, true],
    ['an array of $ref names a contract', { type: 'array', items: { $ref: '#/c/X' } }, true],
    ['a oneOf of $refs names a contract', { oneOf: [{ $ref: '#/a' }, { $ref: '#/b' }] }, true],
    ['a multipart binary body names a contract', { type: 'object', properties: { file: { type: 'string', format: 'binary' } } }, true],
    ['an array of strings does not', { type: 'array', items: { type: 'string' } }, false],
    ['a free-form object does not', { type: 'object' }, false],
    ['an inline object does not', { type: 'object', properties: { id: { type: 'string' } } }, false],
    ['a oneOf with a loose member does not', { oneOf: [{ $ref: '#/a' }, { type: 'object' }] }, false],
    ['a missing schema does not', undefined, false],
  ];
  for (const [name, schema, want] of schemaCases) {
    const got = schemaNamesAContract(schema);
    if (got !== want) failures.push(`${name}: expected ${want}, got ${got}`);
  }

  const REF_BODY = { content: { 'application/json': { schema: { $ref: '#/components/schemas/X' } } } };
  const LOOSE_BODY = { content: { 'application/json': { schema: { type: 'array', items: { type: 'string' } } } } };
  const contractCases = [
    [
      'a published $ref body read by the handler is accepted',
      [['C_m', { route: '/x', method: 'POST', isWrite: true, requestBody: REF_BODY }]],
      [['C_m', { file: 'c.ts', line: 1, bindsBody: true, bindsUpload: false }]],
      [],
    ],
    [
      'a body the spec never publishes is reported',
      [['C_m', { route: '/x', method: 'POST', isWrite: true, requestBody: null }]],
      [['C_m', { file: 'c.ts', line: 1, bindsBody: true, bindsUpload: false }]],
      ['UNPUBLISHED_BODY'],
    ],
    [
      'a published body no handler reads is reported',
      [['C_m', { route: '/x', method: 'POST', isWrite: true, requestBody: REF_BODY }]],
      [['C_m', { file: 'c.ts', line: 1, bindsBody: false, bindsUpload: false }]],
      ['PHANTOM_BODY'],
    ],
    [
      'an @UploadedFile handler is not a phantom body',
      [['C_m', { route: '/x', method: 'POST', isWrite: true, requestBody: REF_BODY }]],
      [['C_m', { file: 'c.ts', line: 1, bindsBody: false, bindsUpload: true }]],
      [],
    ],
    [
      'a free-form published schema is reported',
      [['C_m', { route: '/x', method: 'POST', isWrite: true, requestBody: LOOSE_BODY }]],
      [['C_m', { file: 'c.ts', line: 1, bindsBody: true, bindsUpload: false }]],
      ['FREEFORM_SCHEMA'],
    ],
    [
      'an operation with no matching handler is left to the freshness gate',
      [['C_gone', { route: '/x', method: 'POST', isWrite: true, requestBody: null }]],
      [],
      [],
    ],
  ];
  for (const [name, ops, hands, want] of contractCases) {
    const got = contractFindings(new Map(ops), new Map(hands)).findings.map((f) => f.verdict);
    if (JSON.stringify(got) !== JSON.stringify(want)) {
      failures.push(`${name}: expected ${JSON.stringify(want)}, got ${JSON.stringify(got)}`);
    }
  }

  const baselineCases = [
    ['a plain number parses', '7\n', 7],
    ['comments are skipped', '# provenance\n0\n', 0],
    ['an empty baseline is fatal', '\n', 'throws'],
    ['two records are fatal', '1\n2\n', 'throws'],
    ['a non-numeric record is fatal', 'zero\n', 'throws'],
  ];
  for (const [name, text, want] of baselineCases) {
    let got;
    try {
      got = parseScalarBaseline(text);
    } catch {
      got = 'throws';
    }
    if (got !== want) failures.push(`${name}: expected ${want}, got ${got}`);
  }

  return {
    failures,
    cases:
      bindingCases.length +
      emptyDtoCases.length +
      pipeCases.length +
      overrideCases.length +
      schemaCases.length +
      contractCases.length +
      baselineCases.length,
  };
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

function main() {
  const { failures, cases } = selftest();
  if (failures.length) {
    console.error('FAIL: endpoint DTO-binding detector self-test failed:');
    failures.forEach((failure) => console.error(`  ${failure}`));
    process.exit(1);
  }
  if (process.argv.includes('--selftest')) {
    console.log(`PASS: ${cases} detector cases classified correctly (both YES and NO shapes)`);
    return;
  }

  let program;
  try {
    program = backendProgram();
  } catch (error) {
    console.error(`FAIL: cannot construct the backend TypeScript program: ${error.message}`);
    process.exit(2);
  }
  const checker = program.getTypeChecker();

  const controllerScan = scanControllers(program, checker);
  const pipeScan = scanGlobalPipe(program);
  const contractScan = scanContract(controllerScan.handlers);

  const counts = {
    ...controllerScan.counts,
    specWriteOps: contractScan.writeOps,
    joinedOperations: contractScan.joined,
  };

  // Non-vacuity (INV-VERIFY-002): a scan that matched nothing is NOT a clean
  // tree. Every one of these floors guards a way the corpus could silently
  // vanish — a moved directory, a renamed suffix, a tsconfig exclude, a spec
  // that stopped being regenerated, a decorator rename.
  const breaches = Object.entries(FLOORS)
    .filter(([key, floor]) => (counts[key] ?? 0) < floor)
    .map(([key, floor]) => `${key}=${counts[key] ?? 0} (floor ${floor})`);
  if (breaches.length) {
    console.error(
      'FAIL: INV-SEC-008 endpoint-binding scan is vacuous — ' + breaches.join(', ') + '.\n' +
        '  A scan that matched nothing must never read as a clean tree. ' +
        'The glob, the decorator names, or backend/openapi.json has stopped matching.',
    );
    process.exit(2);
  }
  if (pipeScan.registrations < 1) {
    console.error(
      'FAIL: no `app.useGlobalPipes(new ValidationPipe({...}))` was found in backend/src.\n' +
        '  Every keyless @Body/@Query binding in this repo is validated ONLY by that\n' +
        '  registration; without it this scanner is certifying a pipeline that does not exist.',
    );
    process.exit(2);
  }

  const findings = [...pipeScan.findings, ...controllerScan.findings, ...contractScan.findings];
  findings.sort((a, b) => (a.file + a.line).localeCompare(b.file + b.line));

  const verdictSummary = [...controllerScan.verdicts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([verdict, count]) => `${verdict}=${count}`)
    .join(' ');
  console.log(
    `INV-SEC-008 endpoint bindings: ${counts.controllerFiles} controllers, ` +
      `${counts.handlers} handlers, ${counts.bindings} @Body/@Query bindings ` +
      `(${counts.keylessBindings} keyless), ${counts.joinedOperations} operations joined ` +
      `to ${counts.specWriteOps} spec write ops, ${pipeScan.registrations} global pipe registration(s)`,
  );
  console.log(`  verdicts: ${verdictSummary}`);
  for (const finding of findings) {
    console.log(`  ${finding.file}:${finding.line}  ${finding.verdict}  — ${finding.why}`);
  }

  if (process.argv.includes('--update')) {
    const transition = updateShrinkOnlyRatchet({
      baselinePath: BASELINE,
      current: findings.length,
      parseBaseline: parseScalarBaseline,
      compare: compareScalarDebt,
      serialize: (current, _baseline, original) => {
        const comments = original.split('\n').filter((line) => line.trim().startsWith('#'));
        return [`${current}`, ...comments].join('\n') + '\n';
      },
      label: 'endpoint DTO binding baseline',
    });
    console.log(`baseline ${transition.changed ? 'tightened' : 'unchanged'} at ${findings.length}`);
    return;
  }

  let baseline;
  try {
    baseline = parseScalarBaseline(readFileSync(BASELINE, 'utf8'));
  } catch (error) {
    // Fail closed: a missing or corrupt baseline is never a floor of zero that
    // every scan clears.
    console.error(`FAIL: missing or unreadable baseline at ${BASELINE}: ${error.message}`);
    process.exit(2);
  }
  if (findings.length > baseline) {
    console.error(`FAIL: unvalidated endpoint bindings ${findings.length} > baseline ${baseline}`);
    process.exit(1);
  }
  if (findings.length < baseline) {
    console.error(
      `unvalidated endpoint bindings dropped ${baseline} -> ${findings.length}. ` +
        'Tighten it: node scripts/check-endpoint-dto-binding.mjs --update',
    );
    process.exit(1);
  }
  console.log(`OK: ${findings.length} unvalidated binding(s) (baseline ${baseline})`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
