// Bind a recorded current assertion to an actual expression statement, not a comment or substring.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

export function currentAssertionEvidence(file, assertion) {
  const source = readFileSync(file, 'utf8');
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true,
    file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const matches = [];
  function visit(node) {
    if (ts.isExpressionStatement(node) && /^(?:await\s+)?(?:expect\(|assert\.)/.test(node.getText(ast)) &&
        node.getText(ast) === assertion) matches.push(node);
    ts.forEachChild(node, visit);
  }
  visit(ast);
  assert.equal(matches.length, 1, `current assertion source mismatch: ${file}`);
  let suppressions = 0;
  function count(node) {
    if (ts.isAsExpression(node) || ts.isTypeAssertionExpression(node)) suppressions++;
    ts.forEachChild(node, count);
  }
  count(matches[0]);
  return { suppressions };
}
