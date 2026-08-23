#!/usr/bin/env node
/**
 * INV-CONTRACT-011: whole request objects need concrete class-validator DTOs.
 * Interfaces, Record/any/unknown and inline object types erase their runtime
 * metatype, so Nest's global ValidationPipe cannot validate or whitelist them.
 */
import ts from 'typescript';

const BACKEND_ROOT_FRAGMENT = '/backend/src/';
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
    if (
      call &&
      (call.name === 'Body' || call.name === 'Query') &&
      call.arguments.length === 0
    ) return call.name;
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
    if (ts.isParameter(node) && wholeObjectBinding(node)) {
      if (
        !node.type ||
        !ts.isTypeReferenceNode(node.type) ||
        !ts.isIdentifier(node.type.typeName) ||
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

function validatedClass(declaration, checker, seen = new Set()) {
  if (seen.has(declaration)) return false;
  seen.add(declaration);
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

function programFromBackend() {
  const configPath = ts.findConfigFile('backend', ts.sys.fileExists, 'tsconfig.json');
  if (!configPath) throw new Error('backend/tsconfig.json was not found');
  const raw = ts.readConfigFile(configPath, ts.sys.readFile);
  if (raw.error) throw new Error(ts.flattenDiagnosticMessageText(raw.error.messageText, '\n'));
  const parsed = ts.parseJsonConfigFileContent(raw.config, ts.sys, 'backend');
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
    ['Record has no runtime DTO', 'class C { @Post() x(@Body() body: Record<string, unknown>) {} }', 1],
    ['any has no runtime DTO', 'class C { @Post() x(@Body() body: any) {} }', 1],
    ['inline object has no runtime DTO', 'class C { @Post() x(@Body() body: { id: string }) {} }', 1],
    ['whole query needs a DTO', 'class C { @Get() x(@Query() query: unknown) {} }', 1],
    ['property-bound scalar is outside this rule', "class C { @Get() x(@Query('page') page: number) {} }", 0],
  ];
  return cases.flatMap(([name, source, want]) => {
    const got = invalidWholeBindingSyntaxIn(source).length;
    return got === want ? [] : [`${name}: expected ${want}, got ${got}`];
  });
}

function main() {
  const proofFailures = selftest();
  if (proofFailures.length) {
    console.error('FAIL: controller DTO detector self-test failed:');
    proofFailures.forEach((failure) => console.error(`  ${failure}`));
    process.exit(1);
  }
  if (process.argv.includes('--selftest')) {
    console.log('PASS: 6 controller DTO binding mutation shapes classified correctly');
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
      file.fileName.replaceAll('\\', '/').includes(BACKEND_ROOT_FRAGMENT) &&
      file.fileName.endsWith('.controller.ts') &&
      !file.fileName.endsWith('.spec.controller.ts'),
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
        const decorator = wholeObjectBinding(node);
        if (decorator) {
          bindings += 1;
          let declaration = null;
          if (
            node.type &&
            ts.isTypeReferenceNode(node.type) &&
            ts.isIdentifier(node.type.typeName) &&
            !node.type.typeArguments?.length
          ) {
            declaration = symbolClass(
              checker.getSymbolAtLocation(node.type.typeName),
              checker,
            );
          }
          const line = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1;
          const relative = sourceFile.fileName
            .replaceAll('\\', '/')
            .split(BACKEND_ROOT_FRAGMENT)[1];
          const path = `backend/src/${relative}`;
          if (!declaration) {
            failures.push(
              `${path}:${line}: @${decorator}() uses ${node.type?.getText(sourceFile) ?? '<no type>'}, not a concrete DTO class`,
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
