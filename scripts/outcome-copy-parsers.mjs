/** FR-011: parse data only. Never compile, import or evaluate corpus expressions. */
import { createRequire } from 'node:module';
import ts from 'typescript';
import { createProcessor } from './vendor/outcome-claims/mdx.bundle.mjs';
import remarkGfm from './vendor/outcome-claims/gfm.bundle.mjs';

// Use the portal's declared, locked jsdom HTML-parser dependency, not a hoisted
// undeclared package or an ambient/global install.
const portalRequire = createRequire(new URL('../apps/portal/package.json', import.meta.url));
const htmlRequire = createRequire(portalRequire.resolve('jsdom'));
const { parseFragment } = htmlRequire('parse5');
export const { decodeHTML: decode } = createRequire(htmlRequire.resolve('parse5'))('entities');
const markdownParser = createProcessor({ format: 'md', remarkPlugins: [remarkGfm] });
const mdxParser = createProcessor({ format: 'mdx', remarkPlugins: [remarkGfm] });

function mdxTree(text) {
  try {
    return mdxParser.parse(text);
  } catch (error) {
    // Preserve the static-JSX projection when a newline before `>` would be
    // interpreted as a Markdown blockquote. Fold internal whitespace only in
    // opening tags obtained from a fully parsed TSX tree.
    const prefix = 'const copy = <>';
    const source = ts.createSourceFile(
      'copy.tsx',
      `${prefix}${text}</>;`,
      ts.ScriptTarget.Latest,
      true
    );
    if (source.parseDiagnostics.length) throw error;
    const edits = [];
    function visit(node) {
      if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
        const start = node.getStart(source) - prefix.length;
        const end = node.end - prefix.length;
        if (start >= 0 && end <= text.length)
          edits.push({ start, end, value: text.slice(start, end).replace(/[\r\n]/g, ' ') });
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
    let folded = text;
    for (const { start, end, value } of edits.sort((a, b) => b.start - a.start))
      folded = folded.slice(0, start) + value + folded.slice(end);
    if (folded === text) throw error;
    return mdxParser.parse(folded);
  }
}

function htmlViews(text, separator, attributes) {
  function visit(node) {
    if (node.nodeName === '#text') return node.value;
    if (node.nodeName === '#comment') return '';
    if (['script', 'style'].includes(node.tagName)) return '';
    for (const attr of node.attrs ?? []) attributes.push(attr.value);
    return (node.childNodes ?? []).map(visit).join(separator);
  }
  return visit(parseFragment(text));
}

/** Only a closed static subset of the parser's ESTree, never JavaScript eval. */
function expressionText(node, separator) {
  if (!node) return '';
  if (node.type === 'Program')
    return node.body.map((part) => expressionText(part, separator)).join(separator);
  if (node.type === 'ExpressionStatement') return expressionText(node.expression, separator);
  if (node.type === 'Literal') return typeof node.value === 'string' ? node.value : '';
  if (node.type === 'BinaryExpression' && node.operator === '+')
    return expressionText(node.left, separator) + expressionText(node.right, separator);
  if (node.type === 'TemplateLiteral')
    return node.quasis
      .map(
        (part, index) =>
          part.value.cooked +
          (index < node.expressions.length
            ? `${separator}${expressionText(node.expressions[index], separator)}${separator}`
            : '')
      )
      .join('');
  return '';
}

function markdownViews(tree, separator, attributes) {
  function visit(node) {
    if (node.type === 'html') return htmlViews(node.value, separator, attributes);
    if (node.type === 'mdxjsEsm' || node.type === 'definition') return '';
    if (node.type === 'mdxTextExpression' || node.type === 'mdxFlowExpression')
      return expressionText(node.data?.estree, separator);
    for (const attr of node.attributes ?? []) {
      if (typeof attr.value === 'string') attributes.push(attr.value);
      else if (attr.value?.data?.estree)
        attributes.push(expressionText(attr.value.data.estree, separator));
    }
    if (node.type === 'image' || node.type === 'imageReference') return node.alt ?? '';
    if (typeof node.value === 'string') return decode(node.value);
    return (node.children ?? []).map(visit).join(separator);
  }
  return visit(tree);
}

export function markupSegments(path, text) {
  const attributes = [];
  const values = [];
  if (path.endsWith('.html')) {
    for (const separator of ['', ' ']) values.push(htmlViews(text, separator, attributes));
  } else {
    const trees = [];
    if (path.endsWith('.mdx')) {
      try {
        trees.push(mdxTree(text));
      } catch (error) {
        throw new Error(`cannot parse ${path}: ${error.message}`);
      }
    } else {
      trees.push(markdownParser.parse(text));
      // .md is CommonMark + raw HTML, but historically admits static JSX too.
      // A second real MDX parse covers that projection. MDX errors cannot
      // invalidate legitimate CommonMark (HTML comments, void tags, etc.).
      try {
        trees.push(mdxTree(text));
      } catch {
        /* CommonMark remains authoritative for .md. */
      }
    }
    for (const tree of trees)
      for (const separator of ['', ' ']) values.push(markdownViews(tree, separator, attributes));
    // Keep the established conservative projection for Markdown delimiters
    // straddling an HTML/JSX node. Reparse the projected text with CommonMark;
    // do not strip delimiters or markup with regular expressions.
    for (const value of [...values])
      values.push(markdownViews(markdownParser.parse(value), '', attributes));
  }
  return [...new Set([...values, ...attributes])].map((text) => ({ text, line: 1 }));
}
