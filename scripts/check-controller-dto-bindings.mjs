#!/usr/bin/env node
/**
 * INV-CONTRACT-011: whole request objects need concrete class-validator DTOs.
 * Interfaces, Record/any/unknown and inline object types erase their runtime
 * metatype, so Nest's global ValidationPipe cannot validate or whitelist them.
 */
import ts from 'typescript';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';

const BACKEND_SRC = resolve('backend/src');
const MIN_CONTROLLERS = 430;
const MIN_WHOLE_OBJECT_BINDINGS = 700;
const MAPPED_TYPES = new Set(['PartialType', 'PickType', 'OmitType', 'IntersectionType']);

function decoratorCall(node) {
  const expression = node.expression;
  if (!ts.isCallExpression(expression)) return null;
  const callee = expression.expression;
  return {
    name: ts.isIdentifier(callee)
      ? callee.text
      : ts.isPropertyAccessExpression(callee)
        ? callee.name.text
        : '',
    arguments: expression.arguments,
  };
}

function wholeObjectBinding(parameter) {
  for (const decorator of ts.getDecorators(parameter) ?? []) {
    const call = decoratorCall(decorator);
    if (!call || (call.name !== 'Body' && call.name !== 'Query')) continue;
    const propertyKey = call.arguments[0];
    if (
      propertyKey &&
      (ts.isStringLiteralLike(propertyKey) ||
        ts.isNumericLiteral(propertyKey))
    ) {
      continue;
    }
    return { name: call.name, pipe: propertyKey ?? null };
  }
  return null;
}

/** Syntax proof used by self-tests; semantic class resolution happens live. */
export function invalidWholeBindingSyntaxIn(source) {
  const file = ts.createSourceFile(
    'controller.ts',
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  );
  const lines = [];
  function visit(node) {
    const binding = ts.isParameter(node) ? wholeObjectBinding(node) : null;
    if (binding && !binding.pipe) {
      if (
        !node.type ||
        !ts.isTypeReferenceNode(node.type) ||
        node.type.typeArguments?.length
      ) {
        lines.push(file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1);
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(file);
  return lines;
}

export function wholeObjectBindingCountIn(source) {
  const file = ts.createSourceFile(
    'controller.ts',
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  );
  let count = 0;
  function visit(node) {
    if (ts.isParameter(node) && wholeObjectBinding(node)) count += 1;
    ts.forEachChild(node, visit);
  }
  visit(file);
  return count;
}

/** A Nest route owner is identified by @Controller(), never by its filename. */
export function sourceHasControllerDecorator(source) {
  const file = ts.createSourceFile(
    'arbitrary-name.ts',
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  );
  let found = false;
  function visit(node) {
    if (found) return;
    if (ts.isClassDeclaration(node)) {
      found = (ts.getDecorators(node) ?? []).some(
        (decorator) => decoratorCall(decorator)?.name === 'Controller',
      );
    }
    if (!found) ts.forEachChild(node, visit);
  }
  visit(file);
  return found;
}

function classValidatorImports(sourceFile) {
  const identifiers = new Set();
  const namespaces = new Set();
  for (const statement of sourceFile.statements) {
    if (
      !ts.isImportDeclaration(statement) ||
      !ts.isStringLiteral(statement.moduleSpecifier) ||
      statement.moduleSpecifier.text !== 'class-validator'
    ) continue;
    const clause = statement.importClause;
    if (!clause?.namedBindings) continue;
    if (ts.isNamespaceImport(clause.namedBindings)) {
      namespaces.add(clause.namedBindings.name.text);
    } else {
      for (const element of clause.namedBindings.elements) {
        identifiers.add(element.name.text);
      }
    }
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
  const resolved = symbol.flags & ts.SymbolFlags.Alias
    ? checker.getAliasedSymbol(symbol)
    : symbol;
  return resolved.declarations?.find((declaration) => ts.isClassDeclaration(declaration)) ?? null;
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
    if (ts.isCallExpression(argument)) {
      return mappedTypeCarriesValidation(argument, checker, seen);
    }
    const base = symbolClass(checker.getSymbolAtLocation(argument), checker);
    return Boolean(base && validatedClass(base, checker, seen));
  });
}

// INV-CONTRACT-011: a DTO that accepts NO keys is runtime-validated by the global
// ValidationPipe (whitelist + forbidNonWhitelisted): every supplied key is rejected
// with 400 and an empty object passes. It is admitted only when it is explicitly
// declared — no members, no base class, and a JSDoc line naming this contract — so an
// accidentally empty DTO still fails.
export const EMPTY_DTO_DECLARATION = 'INV-CONTRACT-011: accepts no keys';
export function isDeclaredEmptyDto(declaration) {
  if (declaration.members.length !== 0 || (declaration.heritageClauses ?? []).length !== 0) {
    return false;
  }
  const sourceText = declaration.getSourceFile().getFullText();
  return (ts.getLeadingCommentRanges(sourceText, declaration.getFullStart()) ?? []).some(
    (range) =>
      range.kind === ts.SyntaxKind.MultiLineCommentTrivia &&
      sourceText.slice(range.pos, range.end).includes(EMPTY_DTO_DECLARATION),
  );
}

function validatedClass(declaration, checker, seen = new Set()) {
  if (seen.has(declaration)) return false;
  seen.add(declaration);
  if (isDeclaredEmptyDto(declaration)) return true;
  const imports = classValidatorImports(declaration.getSourceFile());
  if (
    declaration.members.some(
      (member) => ts.isPropertyDeclaration(member) && propertyHasValidator(member, imports),
    )
  ) return true;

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

function objectProperty(object, name) {
  return object.properties.find(
    (property) =>
      ts.isPropertyAssignment(property) &&
      ((ts.isIdentifier(property.name) && property.name.text === name) ||
        (ts.isStringLiteralLike(property.name) && property.name.text === name)),
  );
}

function validParseArrayConfig(object, checker) {
  if (!object || !ts.isObjectLiteralExpression(object)) return false;
  const items = objectProperty(object, 'items');
  const whitelist = objectProperty(object, 'whitelist');
  const forbid = objectProperty(object, 'forbidNonWhitelisted');
  if (
    !items ||
    !whitelist ||
    !forbid ||
    items.initializer.kind === ts.SyntaxKind.ObjectKeyword ||
    whitelist.initializer.kind !== ts.SyntaxKind.TrueKeyword ||
    forbid.initializer.kind !== ts.SyntaxKind.TrueKeyword
  ) {
    return false;
  }
  const itemClass = symbolClass(
    checker.getSymbolAtLocation(items.initializer),
    checker,
  );
  return Boolean(itemClass && validatedClass(itemClass, checker));
}

/** A pipe-bound whole body is valid only when the pipe proves item validation. */
function pipeCarriesValidation(expression, checker) {
  if (ts.isNewExpression(expression)) {
    const constructorName = expression.expression.getText();
    if (constructorName.endsWith('ParseArrayPipe')) {
      return validParseArrayConfig(expression.arguments?.[0], checker);
    }
    expression = expression.expression;
  }
  const declaration = symbolClass(
    checker.getSymbolAtLocation(expression),
    checker,
  );
  if (!declaration) return false;
  const extendsParseArray = (declaration.heritageClauses ?? []).some(
    (clause) =>
      clause.token === ts.SyntaxKind.ExtendsKeyword &&
      clause.types.some((type) => type.expression.getText().endsWith('ParseArrayPipe')),
  );
  if (!extendsParseArray) return false;
  const constructor = declaration.members.find(ts.isConstructorDeclaration);
  if (!constructor?.body) return false;
  for (const statement of constructor.body.statements) {
    if (!ts.isExpressionStatement(statement)) continue;
    const call = statement.expression;
    if (
      ts.isCallExpression(call) &&
      call.expression.kind === ts.SyntaxKind.SuperKeyword &&
      validParseArrayConfig(call.arguments[0], checker)
    ) {
      return true;
    }
  }
  return false;
}

export function isBackendSourcePath(fileName, backendSrc = BACKEND_SRC) {
  const candidate = relative(backendSrc, resolve(fileName));
  return (
    candidate.length > 0 &&
    !candidate.startsWith(`..${sep}`) &&
    candidate !== '..' &&
    !isAbsolute(candidate)
  );
}

function programFromBackend() {
  const configPath = ts.findConfigFile('backend', ts.sys.fileExists, 'tsconfig.json');
  if (!configPath) throw new Error('backend/tsconfig.json was not found');
  const raw = ts.readConfigFile(configPath, ts.sys.readFile);
  if (raw.error) throw new Error(ts.flattenDiagnosticMessageText(raw.error.messageText, '\n'));
  const parsed = ts.parseJsonConfigFileContent(
    raw.config,
    ts.sys,
    dirname(resolve(configPath)),
  );
  if (parsed.errors.length) {
    throw new Error(
      parsed.errors.map((error) => ts.flattenDiagnosticMessageText(error.messageText, '\n')).join('; '),
    );
  }
  return ts.createProgram(parsed.fileNames, parsed.options);
}

export function selftest() {
  const cases = [
    ['class DTO binding stays open', 'class C { @Post() x(@Body() dto: CreateThingDto) {} }', 0],
    ['namespace-qualified DTO stays open', 'class C { @Post() x(@Body() dto: Dto.CreateThingDto) {} }', 0],
    ['Record has no runtime DTO', 'class C { @Post() x(@Body() body: Record<string, unknown>) {} }', 1],
    ['any has no runtime DTO', 'class C { @Post() x(@Body() body: any) {} }', 1],
    ['inline object has no runtime DTO', 'class C { @Post() x(@Body() body: { id: string }) {} }', 1],
    ['whole query needs a DTO', 'class C { @Get() x(@Query() query: unknown) {} }', 1],
    ['property-bound scalar is outside this rule', "class C { @Get() x(@Query('page') page: number) {} }", 0],
    ['pipe-bound body enters semantic validation', 'class C { @Post() x(@Body(SomePipe) body: any) {} }', 0],
    ['property plus pipe stays scalar-bound', "class C { @Post() x(@Body('id', SomePipe) id: string) {} }", 0],
  ];
  const bindingFailures = cases.flatMap(([name, source, want]) => {
    const got = invalidWholeBindingSyntaxIn(source).length;
    return got === want ? [] : [`${name}: expected ${want}, got ${got}`];
  });
  const emptyDtoCases = [
    ['declared empty DTO accepts no keys', `/** ${EMPTY_DTO_DECLARATION}. */\nexport class Q {}`, true],
    ['undeclared empty DTO stays rejected', '/** Query. */\nexport class Q {}', false],
    ['declared DTO with an unvalidated field stays rejected', `/** ${EMPTY_DTO_DECLARATION}. */\nexport class Q { path?: string; }`, false],
    ['declared DTO extending a base is judged by its base', `/** ${EMPTY_DTO_DECLARATION}. */\nexport class Q extends B {}`, false],
    ['a line comment is not a declaration', `// ${EMPTY_DTO_DECLARATION}\nexport class Q {}`, false],
  ];
  const emptyDtoFailures = emptyDtoCases.flatMap(([name, source, want]) => {
    const file = ts.createSourceFile('q.ts', source, ts.ScriptTarget.Latest, true);
    const declaration = file.statements.find(ts.isClassDeclaration);
    const got = Boolean(declaration) && isDeclaredEmptyDto(declaration);
    return got === want ? [] : [`${name}: expected ${want}, got ${got}`];
  });
  const controllerCases = [
    ['decorated nonstandard filename is a controller', '@Controller("x") class X {}', true],
    ['filename prose cannot manufacture a controller', 'const note = "@Controller()";', false],
    ['an injectable service is not a controller', '@Injectable() class X {}', false],
  ];
  const pathCases = [
    ['relative backend source is included', 'backend/src/app.controller.ts', true],
    ['absolute backend source is included', resolve('backend/src/app.controller.ts'), true],
    ['backend sibling is excluded', resolve('backend/test/app.controller.ts'), false],
  ];
  const bindingCountCases = [
    ['pipe-bound body is counted', 'class C { x(@Body(SomePipe) body: any) {} }', 1],
    [
      'property plus pipe remains property-bound',
      "class C { x(@Body('id', SomePipe) id: string) {} }",
      0,
    ],
  ];
  return bindingFailures.concat(
    emptyDtoFailures,
    controllerCases.flatMap(([name, source, want]) => {
      const got = sourceHasControllerDecorator(source);
      return got === want ? [] : [`${name}: expected ${want}, got ${got}`];
    }),
    pathCases.flatMap(([name, fileName, want]) => {
      const got = isBackendSourcePath(fileName);
      return got === want ? [] : [`${name}: expected ${want}, got ${got}`];
    }),
    bindingCountCases.flatMap(([name, source, want]) => {
      const got = wholeObjectBindingCountIn(source);
      return got === want ? [] : [`${name}: expected ${want}, got ${got}`];
    }),
  );
}

function main() {
  const proofFailures = selftest();
  if (proofFailures.length) {
    console.error('FAIL: controller DTO detector self-test failed:');
    proofFailures.forEach((failure) => console.error(`  ${failure}`));
    process.exit(1);
  }
  if (process.argv.includes('--selftest')) {
    console.log('PASS: 17 controller/DTO mutation shapes and 5 empty-DTO declaration shapes classified correctly');
    return;
  }

  let program;
  try {
    program = programFromBackend();
  } catch (error) {
    console.error(`FAIL: cannot construct backend TypeScript program: ${error.message}`);
    process.exit(1);
  }
  const checker = program.getTypeChecker();
  const controllers = program.getSourceFiles().filter(
    (file) =>
      isBackendSourcePath(file.fileName) &&
      !/\.(?:spec|test|d)\.ts$/.test(file.fileName) &&
      sourceHasControllerDecorator(file.text),
  );
  if (controllers.length < MIN_CONTROLLERS) {
    console.error(
      `FAIL: scanned only ${controllers.length} controllers (floor ${MIN_CONTROLLERS})`,
    );
    process.exit(1);
  }

  const failures = [];
  let bindings = 0;
  for (const sourceFile of controllers) {
    function visit(node) {
      if (ts.isParameter(node)) {
        const binding = wholeObjectBinding(node);
        if (binding) {
          bindings += 1;
          let declaration = null;
          if (
            node.type &&
            ts.isTypeReferenceNode(node.type) &&
            !node.type.typeArguments?.length
          ) {
            declaration = symbolClass(
              checker.getSymbolAtLocation(node.type.typeName),
              checker,
            );
          }
          const line = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1;
          const path = relative(resolve('.'), resolve(sourceFile.fileName)).replaceAll(
            '\\',
            '/',
          );
          if (binding.pipe && pipeCarriesValidation(binding.pipe, checker)) {
            // The pipe, rather than the erased Array metatype, owns validation.
          } else if (binding.pipe) {
            failures.push(
              `${path}:${line}: @${binding.name}(pipe) does not prove runtime DTO validation`,
            );
          } else if (!declaration) {
            failures.push(
              `${path}:${line}: @${binding.name}() uses ${node.type?.getText(sourceFile) ?? '<no type>'}, not a concrete DTO class`,
            );
          } else if (!validatedClass(declaration, checker)) {
            failures.push(
              `${path}:${line}: ${declaration.name?.text ?? '<anonymous class>'} has no class-validator metadata`,
            );
          }
        }
      }
      ts.forEachChild(node, visit);
    }
    visit(sourceFile);
  }
  if (bindings < MIN_WHOLE_OBJECT_BINDINGS) {
    console.error(
      `FAIL: scanned only ${bindings} whole request-object bindings (floor ${MIN_WHOLE_OBJECT_BINDINGS})`,
    );
    process.exit(1);
  }
  if (failures.length) {
    console.error('FAIL: request objects without runtime-validatable DTO classes:');
    failures.forEach((failure) => console.error(`  ${failure}`));
    process.exit(1);
  }
  console.log(
    `PASS: ${bindings} whole request-object bindings across ${controllers.length} controllers use validated DTO classes`,
  );
}

if (import.meta.url === `file://${process.argv[1]}`) main();
