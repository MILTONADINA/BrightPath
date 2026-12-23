import * as ts from 'typescript';

/**
 * Feature 19 FR-034: whether one source text reaches the legacy plan table, by a
 * name in code or in a string. Comments are not parsed into nodes. The census in
 * finance-legacy-plan-table.spec.ts feeds every backend source through it.
 */
export function reachesLegacyTable(text: string): boolean {
  const visit = (node: ts.Node): boolean =>
    ((ts.isIdentifier(node) ||
      ts.isStringLiteralLike(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddleOrTemplateTail(node)) &&
      /\bsubscription_plans\b/i.test(node.text)) ||
    (ts.forEachChild(node, visit) ?? false);
  return visit(
    ts.createSourceFile('source.ts', text, ts.ScriptTarget.Latest, true),
  );
}
