import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

// Read-only inventory, not an authorization proof or a replacement for the
// custody regressions. Review each result's caller and purpose separately.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const calls = [];
const rollbacks = [];
function scan(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      scan(path);
      continue;
    }
    if (!path.endsWith('.ts') || /\.(?:spec|test|d)\.ts$/.test(path)) continue;
    const source = ts.createSourceFile(
      path,
      readFileSync(path, 'utf8'),
      ts.ScriptTarget.Latest,
      true
    );
    function visit(node) {
      if (ts.isCallExpression(node)) {
        const expression = node.expression;
        const name = ts.isPropertyAccessExpression(expression)
          ? expression.name.text
          : ts.isIdentifier(expression)
            ? expression.text
            : null;
        const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
        const target = `${relative(root, path)}:${line}`;
        if (name === 'deleteUser') calls.push(`${target} deleteUser`);
        if (
          name === 'updateUserById' &&
          node.arguments.some(
            (argument) =>
              ts.isObjectLiteralExpression(argument) &&
              argument.properties.some(
                (property) =>
                  property.name &&
                  (ts.isIdentifier(property.name) || ts.isStringLiteral(property.name)) &&
                  property.name.text === 'ban_duration'
              )
          )
        )
          calls.push(`${target} ban_duration`);
        if (name === 'rollbackProvisionedAuthUser') rollbacks.push(target);
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
}
scan(join(root, 'backend/src'));
for (const call of calls.sort()) console.log(`IDENTITY_ADMIN_CALL ${call}`);
for (const call of rollbacks.sort()) console.log(`ROLLBACK_CALLER ${call}`);
console.log(
  `R7_IDENTITY_ADMIN_INVENTORY calls=${calls.length} rollback_callers=${rollbacks.length} rc=0`
);
