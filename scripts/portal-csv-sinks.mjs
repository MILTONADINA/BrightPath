import ts from 'typescript';

export const exportModule = 'apps/portal/src/lib/exports/portal-export.ts';

const roots = new Set(['globalThis', 'window', 'self', 'navigator', 'URL']);
function staticText(node) {
  if (!node) return undefined;
  if (ts.isStringLiteralLike(node)) return node.text;
  if (ts.isNumericLiteral(node)) return node.text;
  // Subtraction coerces both operands to numbers; its key cannot name a capability.
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.MinusToken)
    return '[numeric key]';
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    const left = staticText(node.left),
      right = staticText(node.right);
    if (left !== undefined && right !== undefined) return left + right;
  }
  return undefined;
}
function property(node) {
  if (ts.isPropertyAccessExpression(node)) return node.name.text;
  if (ts.isElementAccessExpression(node)) return staticText(node.argumentExpression);
  return undefined;
}
function ambient(node) {
  if (ts.isIdentifier(node)) return roots.has(node.text);
  return (
    (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) &&
    ambient(node.expression)
  );
}
function assignment(node) {
  return (
    ts.isBinaryExpression(node.parent) &&
    node.parent.left === node &&
    node.parent.operatorToken.kind >= ts.SyntaxKind.FirstAssignment &&
    node.parent.operatorToken.kind <= ts.SyntaxKind.LastAssignment
  );
}

function assignedDownload(node) {
  const object = node.parent;
  const call = object?.parent;
  return (
    (ts.isPropertyAssignment(node) || ts.isShorthandPropertyAssignment(node)) &&
    (ts.isIdentifier(node.name) ? node.name.text : staticText(node.name)) === 'download' &&
    ts.isObjectLiteralExpression(object) &&
    ts.isCallExpression(call) &&
    property(call.expression) === 'assign' &&
    ts.isIdentifier(call.expression.expression) &&
    call.expression.expression.text === 'Object' &&
    call.arguments.indexOf(object) > 0
  );
}

/** Capability references are forbidden outside the sole sink owner, even when aliased. */
export function inspectCsvSinks(source) {
  const findings = [];
  function report(node) {
    findings.push({
      line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1,
      expression: node.getText(source),
    });
  }
  function visit(node) {
    if (
      assignedDownload(node) ||
      (ts.isIdentifier(node) && ['Blob', 'createObjectURL', 'clipboard'].includes(node.text)) ||
      (ts.isIdentifier(node) && node.text === 'File' && !ts.isTypeReferenceNode(node.parent)) ||
      ((ts.isStringLiteralLike(node) ||
        ts.isTemplateHead(node) ||
        ts.isTemplateMiddle(node) ||
        ts.isTemplateTail(node)) &&
        (/^data:/i.test(node.text) ||
          ['Blob', 'File', 'createObjectURL', 'clipboard'].includes(node.text))) ||
      (ts.isIdentifier(node) &&
        node.text === 'download' &&
        ((ts.isPropertyAccessExpression(node.parent) && assignment(node.parent)) ||
          ts.isBindingElement(node.parent) ||
          ts.isJsxAttribute(node.parent))) ||
      (ts.isElementAccessExpression(node) &&
        (['Blob', 'File', 'createObjectURL', 'clipboard', 'download'].includes(property(node)) ||
          (property(node) === undefined && (ambient(node.expression) || assignment(node))))) ||
      // Aliasing an ambient root would hide a future computed capability access.
      (ts.isIdentifier(node) &&
        roots.has(node.text) &&
        !(
          (ts.isPropertyAccessExpression(node.parent) ||
            ts.isElementAccessExpression(node.parent)) &&
          node.parent.expression === node
        ) &&
        !ts.isTypeOfExpression(node.parent) &&
        !(ts.isNewExpression(node.parent) && node.text === 'URL')) ||
      ((ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) &&
        ['setAttribute', 'setAttributeNS'].includes(property(node)) &&
        (!(ts.isCallExpression(node.parent) && node.parent.expression === node) ||
          staticText(node.parent.arguments[property(node) === 'setAttributeNS' ? 1 : 0]) ===
            undefined ||
          staticText(node.parent.arguments[property(node) === 'setAttributeNS' ? 1 : 0]) ===
            'download')) ||
      // Unknown computed properties on ambient capability roots cannot be admitted.
      (ts.isElementAccessExpression(node) &&
        property(node) === undefined &&
        ambient(node.expression))
    )
      report(node);
    ts.forEachChild(node, visit);
  }
  visit(source);
  return findings;
}

/** Pin the two CSV capability implementations, not arbitrary same-named producers. */
export function inspectExportOwner(source, checker, isProducer) {
  const findings = [];
  for (const name of ['createCsvBlob', 'copyCsv']) {
    const declaration = source.statements.find(
      (node) => ts.isFunctionDeclaration(node) && node.name?.text === name
    );
    if (!declaration) throw new Error(`Missing export owner contract: ${name}`);
    let sinks = 0;
    function visit(node) {
      let value;
      if (
        ts.isNewExpression(node) &&
        ts.isIdentifier(node.expression) &&
        node.expression.text === 'Blob'
      ) {
        const parts = node.arguments?.[0];
        value =
          parts && ts.isArrayLiteralExpression(parts) && parts.elements.length === 1
            ? parts.elements[0]
            : undefined;
        sinks++;
      } else if (
        ts.isCallExpression(node) &&
        ts.isPropertyAccessExpression(node.expression) &&
        node.expression.name.text === 'writeText'
      ) {
        value = node.arguments[0];
        sinks++;
      } else {
        ts.forEachChild(node, visit);
        return;
      }
      findings.push(...inspectCsvPayload(source, checker, isProducer, value, node));
    }
    visit(declaration);
    if (sinks !== 1)
      throw new Error(`Export owner requires exactly one producer-bound sink: ${name}`);
  }
  return findings;
}

function enclosingFunction(node) {
  while (node && !ts.isFunctionLike(node)) node = node.parent;
  return node;
}

/** CSV owner contract: one direct producer result, or a preceding const in this function. */
export function inspectCsvPayload(source, checker, isProducer, value, sink) {
  function direct(node) {
    return node && ts.isCallExpression(node) && isProducer(node.expression);
  }
  let initializer;
  if (value && ts.isIdentifier(value)) {
    const declaration = checker.getSymbolAtLocation(value)?.valueDeclaration;
    if (
      declaration &&
      ts.isVariableDeclaration(declaration) &&
      declaration.initializer &&
      declaration.parent.flags & ts.NodeFlags.Const &&
      declaration.getStart(source) < sink.getStart(source) &&
      enclosingFunction(declaration) === enclosingFunction(sink)
    )
      initializer = declaration.initializer;
  }
  if (direct(value) || direct(initializer)) return [];
  return [
    {
      line: source.getLineAndCharacterOfPosition(sink.getStart(source)).line + 1,
      expression: value?.getText(source) ?? sink.getText(source),
    },
  ];
}
