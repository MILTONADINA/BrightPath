#!/usr/bin/env node
/**
 * Portal money is never formatted without saying WHICH money it is.
 *
 * `apps/portal/src/lib/utils.ts` declares
 *   export function formatCurrency(amount: number, currency: string = "KES")
 * so `formatCurrency(x)` silently stamps Kenyan shillings on a figure whose
 * denomination the call site never established. `invoices.currency` and
 * `payments.currency` are `VARCHAR(3) DEFAULT 'KES'` PER ROW, and every
 * cross-row total spans whatever currencies the tenant actually bills in — so
 * the default is wrong for every non-KES tenant AND for every mixed ledger.
 * R119 fixed the four parent-home call sites this way; a hand sweep will not
 * hold the rest, because the failure is invisible on a KES tenant.
 *
 * This is a RATCHET, not a ban: each remaining site needs its own currency
 * source (a row's `currency`, a resolved aggregate, or `formatFeeAggregate`
 * from `@/lib/fee-currency` when there is no single one), and that is per-site
 * work. The count may never go UP.
 *
 * Fixing a site means passing a real currency — NOT passing a hardcoded 'KES'
 * to silence the counter, which is the same bug with more typing. R120 found
 * both evasions in routed render code: a literal second argument and JSX such
 * as `KES {invoice.total_amount}`. The TSX parser below counts both without
 * depending on quote style or whitespace (INV-MONEY-001, INV-VERIFY-011/013).
 *
 * Usage:
 *   node scripts/check-portal-money-currency.mjs
 *   node scripts/check-portal-money-currency.mjs --update
 *   node scripts/check-portal-money-currency.mjs --selftest
 */
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import {
  compareCounterDebt,
  updateShrinkOnlyRatchet,
} from './shrink-only-ratchet.mjs';

const ROOT = 'apps/portal/src';
const FLUTTER_ROOT = 'apps/flutter/lib';
const I18N_ROOT = 'apps/portal/src/i18n/languages';
const BASELINE_FILE = 'scripts/.portal-money-currency-baseline';
/** A walk that finds nothing is not a pass — see scripts/check-gate-floors.mjs. */
const MIN_FILES = 500;
const MIN_TSX_FILES = 250;
const MIN_DART_FILES = 350;
const MIN_I18N_FILES = 35;
const ISO_CURRENCIES = new Set(Intl.supportedValuesOf('currency'));
const JSX_CURRENCY_AT_END = /\b([A-Z]{3})(?:\s|&nbsp;|&#160;|&#xA0;)*$/i;
const JSX_CURRENCY_AT_START = /^(?:\s|&nbsp;|&#160;|&#xA0;)*([A-Z]{3})\b/i;
// INV-MONEY-001 / INV-VERIFY-013: a sigil adjacent to an expression invents a
// unit just as surely as `KES` does. Use Unicode's complete currency-symbol
// category so the guard covers every tenant currency, not a hand-curated list.
const JSX_CURRENCY_SIGIL_AT_END =
  /\p{Sc}(?:\s|&nbsp;|&#160;|&#xA0;)*$/u;
const JSX_CURRENCY_SIGIL_AT_START =
  /^(?:\s|&nbsp;|&#160;|&#xA0;)*\p{Sc}/u;
const MONEY_FORMATTER = /^(?:formatCurrency|formatMoney|formatAmount|formatStoredFeeMoney|formatStoredFeeBalance|formatFeeAggregate|formatBillingAmounts|formatInvoiceTotalsByCurrency|formatCollectionMoney|formatLedgerMoney)$/;
// Record formatters take ONE money value that carries its own server currency
// ({ amount, currency } / { amount_minor, currency, exponent }). They have no
// currency parameter and no default, so they are checked on argument 0: a
// missing argument or an object literal without `currency` is bare, and any
// ISO literal inside the argument is an invented unit (INV-MONEY-001).
const MONEY_RECORD_FORMATTER = new Set(['formatCollectionMoney', 'formatLedgerMoney']);
const CURRENCY_ARGUMENT = new Map([
  ['formatCurrency', 1],
  ['formatMoney', 1],
  ['formatAmount', 1],
  ['formatStoredFeeMoney', 1],
  ['formatStoredFeeBalance', 2],
]);
const MONEY_LABEL_KEY = /(?:^|_)(?:amount|balance|price|fee|total|subtotal|cost)(?:_|$)/i;
const BASELINE_PROVENANCE = `# R121-29 detector expansion (INV-MONEY-001, INV-VERIFY-013):
# R120 established AST coverage for money helpers and JSX currency literals.
# R121 additionally makes literal Intl.NumberFormat currency options and every
# Unicode Sc currency sigil adjacent to JSX money visible; the old helper-only
# scan and hand-curated sigil list missed those general shapes. Assigned R121
# sites were removed before this baseline; the remaining newly visible residue
# is reviewed detector debt to drive down, never a product regression or a
# reason to re-baseline a future increase.\n`;

function parseSource(src, scriptKind) {
  return ts.createSourceFile(
    scriptKind === ts.ScriptKind.TS
      ? 'portal-money-currency.ts'
      : 'portal-money-currency.tsx',
    src,
    ts.ScriptTarget.Latest,
    true,
    scriptKind,
  );
}

function lineOf(sourceFile, node) {
  return sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1;
}

function formatterName(node) {
  if (!ts.isCallExpression(node)) return false;
  const name = ts.isIdentifier(node.expression)
    ? node.expression.text
    : ts.isPropertyAccessExpression(node.expression)
      ? node.expression.name.text
      : null;
  return name && MONEY_FORMATTER.test(name) ? name : null;
}

function intlNumberFormatOptions(node) {
  if (!ts.isCallExpression(node) && !ts.isNewExpression(node)) return null;
  const expression = node.expression;
  if (
    !ts.isPropertyAccessExpression(expression) ||
    !ts.isIdentifier(expression.expression) ||
    expression.expression.text !== 'Intl' ||
    expression.name.text !== 'NumberFormat'
  ) return null;
  const options = node.arguments?.[1];
  return options && ts.isObjectLiteralExpression(options) ? options : null;
}

function hardcodedCurrencyOption(options) {
  return options.properties.some((property) => {
    if (!ts.isPropertyAssignment(property)) return false;
    const name =
      (ts.isIdentifier(property.name) || ts.isStringLiteral(property.name))
        ? property.name.text
        : null;
    const value = property.initializer;
    return (
      name === 'currency' &&
      (ts.isStringLiteral(value) || ts.isNoSubstitutionTemplateLiteral(value)) &&
      ISO_CURRENCIES.has(value.text.trim().toUpperCase())
    );
  });
}

function walkAst(node, visit) {
  visit(node);
  ts.forEachChild(node, (child) => walkAst(child, visit));
}

function hasCurrencyProperty(object) {
  return object.properties.some(
    (property) =>
      (ts.isShorthandPropertyAssignment(property) && property.name.text === 'currency') ||
      (ts.isPropertyAssignment(property) &&
        (ts.isIdentifier(property.name) || ts.isStringLiteral(property.name)) &&
        property.name.text === 'currency'),
  );
}

/** Call sites of formatCurrency() that pass no currency. */
export function bareCallsIn(src, scriptKind = ts.ScriptKind.TSX) {
  const sourceFile = parseSource(src, scriptKind);
  const out = [];
  walkAst(sourceFile, (node) => {
    const name = formatterName(node);
    if (name && MONEY_RECORD_FORMATTER.has(name)) {
      const record = node.arguments[0];
      if (!record || (ts.isObjectLiteralExpression(record) && !hasCurrencyProperty(record))) {
        out.push(lineOf(sourceFile, node));
      }
      return;
    }
    const index = name ? CURRENCY_ARGUMENT.get(name) : undefined;
    if (index === undefined) return;
    const argument = node.arguments[index];
    if (!argument) {
      out.push(lineOf(sourceFile, node));
      return;
    }
    // The i18n overload accepts an options object; `{ locale }` still invokes
    // its KES default. A dynamic object may carry a resolved currency, but an
    // object literal proves whether the unit was supplied (INV-MONEY-001/011).
    if (
      name === 'formatCurrency' &&
      ts.isObjectLiteralExpression(argument) &&
      !argument.properties.some(
        (property) =>
          (ts.isShorthandPropertyAssignment(property) &&
            property.name.text === 'currency') ||
          (ts.isPropertyAssignment(property) &&
            ((ts.isIdentifier(property.name) && property.name.text === 'currency') ||
              (ts.isStringLiteral(property.name) && property.name.text === 'currency'))),
      )
    ) {
      out.push(lineOf(sourceFile, node));
    }
  });
  return out;
}

/** Formatter arguments/options that invent a unit instead of reading one. */
export function literalCurrencyCallsIn(src, scriptKind = ts.ScriptKind.TSX) {
  const sourceFile = parseSource(src, scriptKind);
  const out = [];
  walkAst(sourceFile, (node) => {
    const name = formatterName(node);
    const intlOptions = intlNumberFormatOptions(node);
    if (!name && !intlOptions) return;
    // INV-MONEY-001 / INV-VERIFY-013: a literal Intl currency is the same
    // invented-unit defect as formatCurrency(amount, 'KES'). The old checker
    // only recognised house formatter names, leaving routed asset renders
    // invisible even though their constructor options fixed every row to KES.
    if (intlOptions) {
      if (hardcodedCurrencyOption(intlOptions)) {
        out.push(lineOf(sourceFile, node));
      }
      return;
    }
    let hardcoded = false;
    const unitArguments = MONEY_RECORD_FORMATTER.has(name)
      ? node.arguments
      : node.arguments.slice(1);
    for (const argument of unitArguments) {
      walkAst(argument, (candidate) => {
        if (
          (ts.isStringLiteral(candidate) ||
            ts.isNoSubstitutionTemplateLiteral(candidate)) &&
          ISO_CURRENCIES.has(candidate.text.trim().toUpperCase())
        ) {
          hardcoded = true;
        }
      });
    }
    if (hardcoded) out.push(lineOf(sourceFile, node));
  });
  return out;
}

function jsxLiteralText(node) {
  if (ts.isJsxText(node)) return node.text;
  if (
    ts.isJsxExpression(node) &&
    node.expression &&
    (ts.isStringLiteral(node.expression) ||
      ts.isNoSubstitutionTemplateLiteral(node.expression))
  ) {
    return node.expression.text;
  }
  return null;
}

function hasRenderedExpression(node) {
  if (ts.isJsxExpression(node)) {
    return Boolean(
      node.expression &&
        !ts.isStringLiteral(node.expression) &&
        !ts.isNoSubstitutionTemplateLiteral(node.expression),
    );
  }
  // Inspect rendered CHILDREN only. Walking the whole element also visits sx,
  // event-handler and other attribute expressions; then `<Icon sx={...}/>
  // All Students` was misread as amount + ISO currency `ALL`.
  if (ts.isJsxElement(node) || ts.isJsxFragment(node)) {
    return node.children.some((child) => hasRenderedExpression(child));
  }
  return false;
}

function currencyFrom(text, pattern) {
  const rawCode = text?.match(pattern)?.[1];
  // Currency codes rendered as codes are conventionally ALL-UPPER or
  // all-lower. Reject Titlecase words such as "All" (ALL is also an ISO code).
  if (
    !rawCode ||
    (rawCode !== rawCode.toUpperCase() && rawCode !== rawCode.toLowerCase())
  ) return null;
  const code = rawCode.toUpperCase();
  return code && ISO_CURRENCIES.has(code) ? code : null;
}

function hasHardcodedCurrencyText(text, allowLowercase = true) {
  if (!text) return false;
  if (/\p{Sc}/u.test(text)) return true;
  for (const match of text.matchAll(/\b([A-Za-z]{3})\b/g)) {
    const raw = match[1];
    if (
      (raw === raw.toUpperCase() || (allowLowercase && raw === raw.toLowerCase())) &&
      ISO_CURRENCIES.has(raw.toUpperCase())
    ) return true;
  }
  return false;
}

function hasHardcodedCurrencyAtEnd(text) {
  return Boolean(
    currencyFrom(text, JSX_CURRENCY_AT_END) ||
      (text && JSX_CURRENCY_SIGIL_AT_END.test(text)),
  );
}

function hasHardcodedCurrencyAtStart(text) {
  return Boolean(
    currencyFrom(text, JSX_CURRENCY_AT_START) ||
      (text && JSX_CURRENCY_SIGIL_AT_START.test(text)),
  );
}

function embeddedCurrencyExpression(node) {
  if (!ts.isJsxExpression(node) || !node.expression) return false;
  if (ts.isTemplateExpression(node.expression)) {
    const template = node.expression;
    if (hasHardcodedCurrencyAtEnd(template.head.text)) return true;
    return template.templateSpans.some((span) =>
      hasHardcodedCurrencyAtStart(span.literal.text),
    );
  }
  if (
    ts.isBinaryExpression(node.expression) &&
    node.expression.operatorToken.kind === ts.SyntaxKind.PlusToken
  ) {
    const operands = [];
    function flatten(expression) {
      if (
        ts.isBinaryExpression(expression) &&
        expression.operatorToken.kind === ts.SyntaxKind.PlusToken
      ) {
        flatten(expression.left);
        flatten(expression.right);
      } else operands.push(expression);
    }
    flatten(node.expression);
    const hasDynamic = operands.some(
      (operand) =>
        !ts.isStringLiteral(operand) &&
        !ts.isNoSubstitutionTemplateLiteral(operand),
    );
    return hasDynamic && operands.some((operand) => {
      if (
        !ts.isStringLiteral(operand) &&
        !ts.isNoSubstitutionTemplateLiteral(operand)
      ) return false;
      return Boolean(
        hasHardcodedCurrencyAtEnd(operand.text) ||
          hasHardcodedCurrencyAtStart(operand.text),
      );
    });
  }
  return false;
}

/** JSX literals adjacent to a rendered expression, in either direction. */
export function jsxCurrencyLiteralsIn(src, scriptKind = ts.ScriptKind.TSX) {
  const sourceFile = parseSource(src, scriptKind);
  const out = [];
  walkAst(sourceFile, (node) => {
    if (!ts.isJsxElement(node) && !ts.isJsxFragment(node)) return;
    const children = node.children;
    for (const child of children) {
      if (embeddedCurrencyExpression(child)) {
        out.push(lineOf(sourceFile, child));
      }
    }
    for (let i = 0; i + 1 < children.length; i += 1) {
      const left = children[i];
      const right = children[i + 1];
      if (
        (hasHardcodedCurrencyAtEnd(jsxLiteralText(left)) &&
          hasRenderedExpression(right)) ||
        (hasRenderedExpression(left) &&
          hasHardcodedCurrencyAtStart(jsxLiteralText(right)))
      ) out.push(lineOf(sourceFile, left));
    }
  });
  return out;
}

function functionName(node) {
  if (ts.isFunctionDeclaration(node) || ts.isMethodDeclaration(node)) {
    return node.name && ts.isIdentifier(node.name) ? node.name.text : null;
  }
  if (
    (ts.isArrowFunction(node) || ts.isFunctionExpression(node)) &&
    ts.isVariableDeclaration(node.parent) &&
    ts.isIdentifier(node.parent.name)
  ) return node.parent.name.text;
  return null;
}

/** Custom fixed-unit formatter definitions, independent of helper allow-lists. */
export function currencyInventingFormatterDefinitionsIn(
  src,
  scriptKind = ts.ScriptKind.TSX,
) {
  const sourceFile = parseSource(src, scriptKind);
  const out = [];
  walkAst(sourceFile, (node) => {
    if (
      !ts.isFunctionDeclaration(node) &&
      !ts.isMethodDeclaration(node) &&
      !ts.isArrowFunction(node) &&
      !ts.isFunctionExpression(node)
    ) return;
    const name = functionName(node);
    const fixedCodeName = name?.startsWith('format')
      ? name.slice('format'.length).toUpperCase()
      : '';
    if (
      !name ||
      (!/^format.*(?:money|currency|amount|price|fee|balance|total)$/i.test(name) &&
        !ISO_CURRENCIES.has(fixedCodeName))
    ) {
      return;
    }
    const parameters = node.parameters
      .filter((parameter) => ts.isIdentifier(parameter.name))
      .map((parameter) => parameter.name.text);
    if (parameters.some((parameter) => /currency|currencyCode|moneyUnit/i.test(parameter))) {
      return;
    }
    let hasUnit = false;
    let usesValue = false;
    const body = node.body;
    if (!body) return;
    walkAst(body, (candidate) => {
      if (
        (ts.isStringLiteral(candidate) ||
          ts.isNoSubstitutionTemplateLiteral(candidate) ||
          candidate.kind === ts.SyntaxKind.TemplateHead ||
          candidate.kind === ts.SyntaxKind.TemplateMiddle ||
          candidate.kind === ts.SyntaxKind.TemplateTail) &&
        hasHardcodedCurrencyText(candidate.text)
      ) hasUnit = true;
      if (ts.isIdentifier(candidate) && parameters.includes(candidate.text)) usesValue = true;
    });
    if (hasUnit && usesValue) out.push(lineOf(sourceFile, node));
  });
  return out;
}

/** Hardcoded units combined with a Dart interpolation or concatenated value. */
export function dartCurrencyRendersIn(src) {
  const out = [];
  const strings = /'''[\s\S]*?'''|"""[\s\S]*?"""|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"/g;
  for (const match of src.matchAll(strings)) {
    const before = src.slice(Math.max(0, match.index - 1), match.index);
    if (before === 'r' || before === 'R') continue;
    const raw = match[0];
    const body = raw.startsWith("'''") || raw.startsWith('"""')
      ? raw.slice(3, -3)
      : raw.slice(1, -1);
    const interpolates = /\$\{[^}]+\}|\$[A-Za-z_]\w*/.test(body);
    const literalPortion = body
      .replace(/\$\{[^}]+\}|\$[A-Za-z_]\w*/g, '')
      .replace(/\$(?=\{|[A-Za-z_])/g, '');
    if (!hasHardcodedCurrencyText(literalPortion, false)) continue;
    const after = src.slice(match.index + raw.length).match(/^\s*\+\s*/);
    if (interpolates || after) {
      out.push(src.slice(0, match.index).split('\n').length);
    }
  }
  return [...new Set(out)];
}

/** Currency-bearing static labels on amount-like i18n keys. */
export function jsonCurrencyLabelsIn(src) {
  const value = JSON.parse(src);
  const out = [];
  function visit(node, path = []) {
    if (!node || typeof node !== 'object' || Array.isArray(node)) return;
    for (const [key, child] of Object.entries(node)) {
      const childPath = [...path, key];
      if (
        typeof child === 'string' &&
        MONEY_LABEL_KEY.test(key) &&
        hasHardcodedCurrencyText(child)
      ) out.push({ path: childPath.join('.'), value: child });
      else visit(child, childPath);
    }
  }
  visit(value);
  return out;
}

const SELFTEST = [
  ['formatCurrency(total)', 1, 0, 0],
  ['formatCurrency(Number(x || 0))', 1, 0, 0],
  ['formatCurrency(a + b)', 1, 0, 0],
  // A comma INSIDE a nested call is not a second argument.
  ['formatCurrency(Math.max(a, b))', 1, 0, 0],
  ['formatCurrency(fmt("a,b"))', 1, 0, 0],
  // Dynamic row/aggregate currency is the legitimate path and must stay open.
  ['formatCurrency(total, currency)', 0, 0, 0],
  ['formatCurrency(row.amount, row.currency)', 0, 0, 0],
  ['money.formatCurrency(row.amount, resolveCurrency(row))', 0, 0, 0],
  // Quote style, template literals, whitespace and line breaks cannot evade it.
  ['formatCurrency(x, "USD")', 0, 1, 0],
  ["formatCurrency(x, 'KES')", 0, 1, 0],
  ['formatCurrency(\n x,\n `NGN`\n)', 0, 1, 0],
  ['formatCurrency(x, "RWF")', 0, 1, 0],
  ['formatCurrency(x, "kes")', 0, 1, 0],
  ['formatCurrency(x, { currency: "USD" })', 0, 1, 0],
  ['formatCurrency(x, { currency })', 0, 0, 0],
  ['formatCurrency(x, { locale: "en-KE" })', 1, 0, 0],
  ['formatCurrency(x, currencyOptions)', 0, 0, 0],
  ['formatMoney(total)', 1, 0, 0],
  ['formatMoney(total, "NGN")', 0, 1, 0],
  ['formatStoredFeeMoney(total, "KES")', 0, 1, 0],
  ['formatStoredFeeBalance(total, paid, `USD`)', 0, 1, 0],
  // Record formatters read the unit from the money value itself.
  ['formatCollectionMoney(row.money)', 0, 0, 0],
  ['formatLedgerMoney(detail.source_remaining)', 0, 0, 0],
  ['formatCollectionMoney({ amount: row.balance, currency: row.currency })', 0, 0, 0],
  ['formatCollectionMoney(amount(row.balance, row.currency))', 0, 0, 0],
  ['formatCollectionMoney()', 1, 0, 0],
  ['formatLedgerMoney({ amount_minor: row.amount, exponent: 2 })', 1, 0, 0],
  ['formatCollectionMoney({ amount: row.balance, currency: "KES" })', 0, 1, 0],
  ['formatLedgerMoney(money(row.amount, `USD`))', 0, 1, 0],
  ['formatCurrencyCompact(x)', 0, 0, 0],
  ['myFormatCurrency(x)', 0, 0, 0],
  ['formatCurrency(a); formatCurrency(b, c); formatCurrency(d)', 2, 0, 0],
  ['new Intl.NumberFormat("en-US", { style: "currency", currency: "KES" }).format(amount)', 0, 1, 0],
  ['new Intl.NumberFormat("en-US", { style: "currency", "currency": "KES" }).format(amount)', 0, 1, 0],
  ['new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount)', 0, 0, 0],
  ['Intl.NumberFormat("en-US", { currency: `USD` }).format(amount)', 0, 1, 0],
  ['new Intl.NumberFormat("en-US", currencyOptions).format(amount)', 0, 0, 0],
  ['new Other.NumberFormat("en-US", { currency: "KES" }).format(amount)', 0, 0, 0],
  ['new Intl.NumberFormat("en-US", { currencyDisplay: "code" }).format(amount)', 0, 0, 0],
  ['<span>KES {invoice.total_amount}</span>', 0, 0, 1],
  ['<span>\n  NGN\n  {balance.toLocaleString()}\n</span>', 0, 0, 1],
  ['<span>RWF {amount}</span>', 0, 0, 1],
  ['<span>{"KES "}{amount}</span>', 0, 0, 1],
  ['<span>KES&nbsp;{amount}</span>', 0, 0, 1],
  ['<span>kes {amount}</span>', 0, 0, 1],
  ['<span>KES <strong>{amount}</strong></span>', 0, 0, 1],
  ['<span>{amount} KES</span>', 0, 0, 1],
  ['<span>{`KES ${amount}`}</span>', 0, 0, 1],
  ['<span>{`${amount} KES`}</span>', 0, 0, 1],
  ['<span>{"KES " + amount}</span>', 0, 0, 1],
  ['<span>{amount + " KES"}</span>', 0, 0, 1],
  ['<span>${amount}</span>', 0, 0, 1],
  // U+20AD is intentionally outside the old hand-curated symbol list.
  ['<span>₭&nbsp;{amount}</span>', 0, 0, 1],
  ['<span>{amount} £</span>', 0, 0, 1],
  ['<span>{"€ "}{amount}</span>', 0, 0, 1],
  ['<span>$<strong>{amount}</strong></span>', 0, 0, 1],
  ['<span>{`$${amount}`}</span>', 0, 0, 1],
  ['<span>{"$" + amount}</span>', 0, 0, 1],
  ['<span>{/* note */} KES {amount}</span>', 0, 0, 1],
  ['<span>All {students.length} students</span>', 0, 0, 0],
  ['<span>{row.currency} {row.amount}</span>', 0, 0, 0],
  ['const example = "KES {amount}";', 0, 0, 0],
];

const EXTENDED_SELFTEST = [
  {
    label: 'custom formatter',
    got: () => currencyInventingFormatterDefinitionsIn(
      'function formatKes(amount: number) { return `KES ${amount}`; }',
      ts.ScriptKind.TS,
    ).length,
    want: 1,
  },
  {
    label: 'currency-aware formatter',
    got: () => currencyInventingFormatterDefinitionsIn(
      'function formatMoney(amount: number, currency: string) { return `${currency} ${amount}`; }',
      ts.ScriptKind.TS,
    ).length,
    want: 0,
  },
  {
    label: 'Dart interpolated fixed unit',
    got: () => dartCurrencyRendersIn("Text('KES ${invoice.balance}')").length,
    want: 1,
  },
  {
    label: 'Dart concatenated fixed unit',
    got: () => dartCurrencyRendersIn("Text('USD ' + invoice.balance.toString())").length,
    want: 1,
  },
  {
    label: 'Dart row currency',
    got: () => dartCurrencyRendersIn("Text('${invoice.currency} ${invoice.balance}')").length,
    want: 0,
  },
  {
    label: 'i18n amount label',
    got: () => jsonCurrencyLabelsIn('{"amount_label":"Amount (KES)"}').length,
    want: 1,
  },
  {
    label: 'i18n generic M-Pesa constraint',
    got: () => jsonCurrencyLabelsIn('{"mpesa_kes_only":"M-Pesa accepts KES only"}').length,
    want: 0,
  },
];

function walk(dir, acc) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) {
      if (name === 'node_modules' || name === 'tests') continue;
      walk(p, acc);
    } else if (/\.tsx?$/.test(name) && !/\.(test|spec)\.tsx?$/.test(name)) {
      acc.push(p);
    }
  }
  return acc;
}

function walkByExtension(dir, extension) {
  const acc = [];
  function visit(current) {
    for (const name of readdirSync(current)) {
      const path = join(current, name);
      const metadata = statSync(path);
      if (metadata.isDirectory()) {
        if (name !== 'node_modules' && name !== 'test' && name !== 'tests') visit(path);
      } else if (extension.test(name)) acc.push(path);
    }
  }
  visit(dir);
  return acc;
}

function main() {
  if (process.argv.includes('--selftest')) {
    let bad = 0;
    for (const [code, wantBare, wantLiteral, wantJsx] of SELFTEST) {
      const got = [
        bareCallsIn(code).length,
        literalCurrencyCallsIn(code).length,
        jsxCurrencyLiteralsIn(code).length,
      ];
      const want = [wantBare, wantLiteral, wantJsx];
      if (got.some((count, index) => count !== want[index])) {
        console.error(
          `SELFTEST MISMATCH want=${want.join('/')} got=${got.join('/')}: ${code}`,
        );
        bad += 1;
      }
    }
    for (const test of EXTENDED_SELFTEST) {
      const got = test.got();
      if (got !== test.want) {
        console.error(`SELFTEST MISMATCH ${test.label}: want=${test.want} got=${got}`);
        bad += 1;
      }
    }
    if (bad) process.exit(1);
    console.log(`PASS: ${SELFTEST.length + EXTENDED_SELFTEST.length} selftest cases`);
    return;
  }

  const files = walk(ROOT, []);
  const tsxFiles = files.filter((file) => file.endsWith('.tsx'));
  const dartFiles = walkByExtension(FLUTTER_ROOT, /\.dart$/);
  const i18nFiles = walkByExtension(I18N_ROOT, /\.json$/);
  if (files.length < MIN_FILES) {
    console.error(
      `FAIL: scanned only ${files.length} portal source files (expected >= ${MIN_FILES}) — the tree is missing or the walk broke.`,
    );
    process.exit(1);
  }
  if (tsxFiles.length < MIN_TSX_FILES) {
    console.error(
      `FAIL: scanned only ${tsxFiles.length} portal TSX render files (expected >= ${MIN_TSX_FILES}) — JSX money could be invisible.`,
    );
    process.exit(1);
  }
  if (dartFiles.length < MIN_DART_FILES) {
    console.error(
      `FAIL: scanned only ${dartFiles.length} Flutter Dart files (expected >= ${MIN_DART_FILES}).`,
    );
    process.exit(1);
  }
  if (i18nFiles.length < MIN_I18N_FILES) {
    console.error(
      `FAIL: scanned only ${i18nFiles.length} portal i18n files (expected >= ${MIN_I18N_FILES}).`,
    );
    process.exit(1);
  }

  const bareHits = [];
  const literalHits = [];
  const jsxHits = [];
  const customFormatterHits = [];
  const dartHits = [];
  const i18nHits = [];
  for (const f of files) {
    const src = readFileSync(f, 'utf8');
    const scriptKind = f.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
    for (const line of bareCallsIn(src, scriptKind)) bareHits.push(`${f}:${line}`);
    for (const line of literalCurrencyCallsIn(src, scriptKind)) literalHits.push(`${f}:${line}`);
    if (f.endsWith('.tsx')) {
      for (const line of jsxCurrencyLiteralsIn(src, scriptKind)) jsxHits.push(`${f}:${line}`);
    }
    for (const line of currencyInventingFormatterDefinitionsIn(src, scriptKind)) {
      customFormatterHits.push(`${f}:${line}`);
    }
  }
  for (const f of dartFiles) {
    for (const line of dartCurrencyRendersIn(readFileSync(f, 'utf8'))) {
      dartHits.push(`${f}:${line}`);
    }
  }
  for (const f of i18nFiles) {
    const src = readFileSync(f, 'utf8');
    let labels;
    try {
      labels = jsonCurrencyLabelsIn(src);
    } catch (error) {
      console.error(`FAIL: cannot parse i18n JSON ${f}: ${error.message}`);
      process.exit(1);
    }
    for (const label of labels) {
      const index = src.indexOf(JSON.stringify(label.value).slice(1, -1));
      const line = index < 0 ? 1 : src.slice(0, index).split('\n').length;
      i18nHits.push(`${f}:${line} (${label.path})`);
    }
  }

  const counts = {
    bare_calls: bareHits.length,
    literal_currency_args: literalHits.length,
    jsx_currency_literals: jsxHits.length,
  };

  if (process.argv.includes('--update')) {
    const keys = Object.keys(counts);
    const transition = updateShrinkOnlyRatchet({
      baselinePath: BASELINE_FILE,
      current: counts,
      parseBaseline: (text) => {
        const value = Object.fromEntries(
          text.split('\n')
            .filter((line) => line.includes('=') && !line.trimStart().startsWith('#'))
            .map((line) => {
              const [name, raw] = line.split('=', 2);
              if (!/^\d+$/.test(raw.trim())) throw new Error(`non-numeric ${name.trim()}`);
              return [name.trim(), Number(raw.trim())];
            }),
        );
        return value;
      },
      compare: (current, baseline) => compareCounterDebt(current, baseline, keys),
      serialize: (current) =>
        `${BASELINE_PROVENANCE}${Object.entries(current)
          .map(([name, count]) => `${name}=${count}`)
          .join('\n')}\n`,
      label: 'portal money/currency baseline',
    });
    console.log(
      `baseline ${transition.changed ? 'tightened' : 'unchanged'} -> bare=${counts.bare_calls}, literal-arg=${counts.literal_currency_args}, JSX-literal=${counts.jsx_currency_literals}`,
    );
    return;
  }

  const baseline = Object.fromEntries(
    readFileSync(BASELINE_FILE, 'utf8')
      .split('\n')
      .filter((line) => line.includes('=') && !line.trimStart().startsWith('#'))
      .map((line) => {
        const [name, value] = line.split('=', 2);
        return [name.trim(), Number(value)];
      }),
  );
  for (const name of Object.keys(counts)) {
    if (!Number.isFinite(baseline[name])) {
      console.error(`FAIL: ${BASELINE_FILE} does not contain numeric ${name}.`);
      process.exit(1);
    }
  }

  console.log(
    `portal money-unit scan over ${files.length} files (${tsxFiles.length} TSX):`,
  );
  console.log(`  bare money-formatter calls: ${counts.bare_calls} (baseline ${baseline.bare_calls})`);
  console.log(
    `  hardcoded currency arguments: ${counts.literal_currency_args} (baseline ${baseline.literal_currency_args})`,
  );
  console.log(
    `  hardcoded JSX currency literals: ${counts.jsx_currency_literals} (baseline ${baseline.jsx_currency_literals})`,
  );

  const zeroBaselineRegressions = [
    ['fixed-unit custom formatter definition', customFormatterHits],
    ['hardcoded Flutter currency render', dartHits],
    ['hardcoded amount-like i18n label', i18nHits],
  ].filter(([, hits]) => hits.length > 0);

  const regressions = [
    ['bare money-formatter call', bareHits, 'bare_calls'],
    ['hardcoded formatter currency literal', literalHits, 'literal_currency_args'],
    ['hardcoded JSX currency literal', jsxHits, 'jsx_currency_literals'],
  ].filter(([, hits, name]) => hits.length > baseline[name]);
  if (regressions.length > 0) {
    console.error('FAIL: new money figures invent a currency instead of reading it:');
    for (const [label, hits] of regressions) {
      console.error(`  ${label}:`);
      for (const hit of hits.slice(0, 40)) console.error(`    ${hit}`);
    }
    process.exit(1);
  }
  if (zeroBaselineRegressions.length > 0) {
    console.error('FAIL: money-unit invariant has zero-baseline findings:');
    for (const [label, hits] of zeroBaselineRegressions) {
      console.error(`  ${label}:`);
      for (const hit of hits.slice(0, 40)) console.error(`    ${hit}`);
    }
    process.exit(1);
  }
  const improved = Object.keys(counts).some((name) => counts[name] < baseline[name]);
  console.log(
    improved
      ? 'PASS (improved — tighten with: node scripts/check-portal-money-currency.mjs --update)'
      : 'PASS',
  );
}

main();
