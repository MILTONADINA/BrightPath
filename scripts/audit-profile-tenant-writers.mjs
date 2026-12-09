// INV-TENANCY-027: read-only writer inventory; authorization still needs review.
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, relative, join } from 'node:path';
import { createRequire } from 'node:module';
const root = resolve(import.meta.dirname, '..');
const require = createRequire(resolve(root, 'backend/package.json'));
const ts = require('typescript');
const writes = new Set(['create', 'createMany', 'insert', 'upsert', 'update', 'updateMany']);
function scan(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      scan(path);
      continue;
    }
    if (!path.endsWith('.ts') || /(?:\.spec|\.test|_test|\.d)\.ts$/.test(path)) continue;
    const source = ts.createSourceFile(
      path,
      readFileSync(path, 'utf8'),
      ts.ScriptTarget.Latest,
      true
    );
    function visit(node) {
      if (
        ts.isCallExpression(node) &&
        ts.isPropertyAccessExpression(node.expression) &&
        writes.has(node.expression.name.text)
      ) {
        const receiver = node.expression.expression;
        const backend =
          ts.isPropertyAccessExpression(receiver) && receiver.name.text === 'profiles';
        const edge = /\.from\(["']profiles["']\)/.test(receiver.getText(source));
        if (backend || edge) {
          const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
          const payload = node.arguments
            .map((arg) => arg.getText(source))
            .join(' ')
            .replace(/\s+/g, ' ');
          console.log(
            `PROFILE_WRITER ${relative(root, path)}:${line} ${node.expression.name.text} ${payload}`
          );
        }
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
}
scan(resolve(root, 'backend/src'));
scan(resolve(root, 'supabase/functions'));
console.log('R10_PROFILE_WRITER_INVENTORY rc=0');
