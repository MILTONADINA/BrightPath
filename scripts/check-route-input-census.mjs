#!/usr/bin/env node
// SEC-049 / INV-SEC-008: zero-debt identifier gate and query sweep inventory.
import assert from 'node:assert/strict';
import ts from 'typescript';
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { classifyBinding } from './check-endpoint-dto-binding.mjs';

const ID_PIPES = new Set([
  'ParseUUIDPipe',
  'ParseIntPipe',
  'ParseEnumPipe',
  'ReleaseProfileIdPipe',
  'CountryCodePipe',
  'OpaqueRouteIdPipe',
]);
function files(root) {
  return readdirSync(root, { withFileTypes: true }).flatMap((entry) => {
    const path = join(root, entry.name);
    return entry.isDirectory()
      ? files(path)
      : path.endsWith('.ts') && !/\.(spec|test|d)\.ts$/.test(path)
        ? [path]
        : [];
  });
}
function nameOf(expression) {
  if (ts.isNewExpression(expression) || ts.isCallExpression(expression))
    return nameOf(expression.expression);
  return ts.isPropertyAccessExpression(expression) ? expression.name.text : expression.getText();
}
function calls(node) {
  return (ts.getDecorators(node) ?? []).flatMap(({ expression }) =>
    ts.isCallExpression(expression)
      ? [{ name: nameOf(expression.expression), args: expression.arguments }]
      : []
  );
}
export function census(source, path = 'fixture.ts', checker, givenFile) {
  const file = givenFile ?? ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true);
  const aliases = new Map();
  for (const declaration of file.statements.filter(ts.isImportDeclaration)) {
    const bindings = declaration.importClause?.namedBindings;
    if (bindings && ts.isNamedImports(bindings)) {
      for (const item of bindings.elements)
        aliases.set(item.name.text, item.propertyName?.text ?? item.name.text);
    }
  }
  const canonical = (name) => aliases.get(name) ?? name;
  const typeOnlyNames = new Set();
  for (const declaration of file.statements.filter(ts.isImportDeclaration)) {
    const clause = declaration.importClause;
    if (clause?.namedBindings && ts.isNamedImports(clause.namedBindings)) {
      for (const item of clause.namedBindings.elements)
        if (clause.isTypeOnly || item.isTypeOnly) typeOnlyNames.add(item.name.text);
    }
  }
  function pipeHolds(expression, seen = new Set()) {
    if (ID_PIPES.has(canonical(nameOf(expression)))) return true;
    if (seen.has(expression)) return false;
    seen.add(expression);
    if (ts.isArrowFunction(expression)) return pipeHolds(expression.body, seen);
    const symbol = checker?.getSymbolAtLocation(
      ts.isCallExpression(expression) ? expression.expression : expression
    );
    const declaration = symbol?.declarations?.find(ts.isVariableDeclaration);
    return declaration?.initializer ? pipeHolds(declaration.initializer, seen) : false;
  }
  const findings = [];
  for (const owner of file.statements.filter(ts.isClassDeclaration)) {
    if (!calls(owner).some((call) => canonical(call.name) === 'Controller')) continue;
    for (const method of owner.members.filter(ts.isMethodDeclaration)) {
      const decorators = calls(method);
      const route = decorators.find((call) =>
        /^(Get|Post|Put|Patch|Delete|All|Options|Head|Sse)$/.test(canonical(call.name))
      );
      if (!route) continue;
      for (const parameter of method.parameters) {
        for (const call of calls(parameter)) {
          const key = call.args[0];
          const line = file.getLineAndCharacterOfPosition(parameter.getStart(file)).line + 1;
          const label = `${owner.name?.text}.${method.name.getText(file)}`;
          const literal = key && ts.isStringLiteralLike(key) ? key.text : undefined;
          const id = literal === undefined || /(?:^id$|Id$|_id$|ID$)/.test(literal);
          const validPipe = call.args
            .slice(literal === undefined ? 0 : 1)
            .some((arg) => pipeHolds(arg));
          const dto =
            literal === undefined &&
            checker &&
            classifyBinding({
              decorator: { name: 'Param', args: call.args },
              typeNode: parameter.type,
              typeOnlyNames,
              checker,
              parameter,
            })[0] === 'DTO';
          if (canonical(call.name) === 'Param' && id && !validPipe && !dto) {
            findings.push({ kind: 'id', path, line, label, key: literal ?? '<whole/dynamic>' });
          }
          if (
            canonical(call.name) === 'Query' &&
            /^(Get|Head|Sse)$/.test(canonical(route.name)) &&
            (literal !== undefined ||
              !parameter.type ||
              !ts.isTypeReferenceNode(parameter.type) ||
              (checker &&
                classifyBinding({
                  decorator: { name: 'Query', args: call.args },
                  typeNode: parameter.type,
                  typeOnlyNames,
                  checker,
                  parameter,
                })[0] !== 'DTO'))
          ) {
            findings.push({ kind: 'query', path, line, label, key: literal ?? '<non-DTO>' });
          }
        }
      }
    }
  }
  return findings;
}
function selftest() {
  const fixture = (parameter) =>
    `@Controller('x') class C { @Get(':studentId') read(${parameter}) {} }`;
  for (const parameter of [
    "@Param('studentId') id: string",
    "@Param('studentId', new DefaultValuePipe('x')) id: string",
    '@Param() ids: Record<string, string>',
  ]) {
    assert.equal(census(fixture(parameter)).filter((item) => item.kind === 'id').length, 1);
  }
  for (const pipe of ID_PIPES)
    assert.deepEqual(census(fixture(`@Param('studentId', ${pipe}) id: string`)), []);
  assert.deepEqual(
    census(
      `import { ParseUUIDPipe as U, Param as P } from '@nestjs/common'; ${fixture("@P('studentId', new U()) id: string")}`
    ),
    []
  );
  assert.equal(census(fixture("@Query('limit') size: number"))[0].kind, 'query');
  assert.equal(census(fixture('@Query() input: object'))[0].kind, 'query');
  assert.deepEqual(census(fixture('@Query() input: SearchQueryDto')), []);
  console.log('PASS: route-input census hostile and preservation self-tests');
}
if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--selftest')) selftest();
  else {
    const configPath = 'backend/tsconfig.build.json';
    const config = ts.readConfigFile(configPath, ts.sys.readFile);
    const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, resolve('backend'));
    const program = ts.createProgram(parsed.fileNames, parsed.options);
    const checker = program.getTypeChecker();
    const findings = files('backend/src').flatMap((path) => {
      const file = program.getSourceFile(resolve(path));
      return census(readFileSync(path, 'utf8'), path, checker, file);
    });
    if (process.argv.includes('--json')) console.log(JSON.stringify(findings, null, 2));
    else
      for (const item of findings)
        console.log(`${item.kind} ${item.path}:${item.line} ${item.label} ${item.key}`);
    const ids = findings.filter((item) => item.kind === 'id');
    console.log(
      `CENSUS: ${ids.length} unvalidated id parameters; ${new Set(findings.filter((item) => item.kind === 'query').map((item) => item.label)).size} read handlers without whole-query DTO bindings`
    );
    if (ids.length) process.exitCode = 1;
    else console.log('PASS: every route identifier has a UUID or documented-format pipe');
  }
}
