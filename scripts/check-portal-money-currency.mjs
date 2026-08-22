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

const ROOT = 'apps/portal/src';
const BASELINE_FILE = 'scripts/.portal-money-currency-baseline';
/** A walk that finds nothing is not a pass — see scripts/check-gate-floors.mjs. */
const MIN_FILES = 500;
const MIN_TSX_FILES = 250;
const ISO_CURRENCIES = new Set(Intl.supportedValuesOf('currency'));
const JSX_CURRENCY_AT_END = /\b([A-Z]{3})(?:\s|&nbsp;|&#160;|&#xA0;)*$/i;
const JSX_CURRENCY_AT_START = /^(?:\s|&nbsp;|&#160;|&#xA0;)*([A-Z]{3})\b/i;
const JSX_CURRENCY_SIGIL_AT_END =
  /[$€£¥₦₹₩₽₺₴₫₱₪₡₲₵₸₼₾₪₿](?:\s|&nbsp;|&#160;|&#xA0;)*$/;
const JSX_CURRENCY_SIGIL_AT_START =
  /^(?:\s|&nbsp;|&#160;|&#xA0;)*[$€£¥₦₹₩₽₺₴₫₱₪₡₲₵₸₼₾₪₿]/;
const MONEY_FORMATTER = /^(?:formatCurrency|formatMoney|formatAmount|formatStoredFeeMoney|formatStoredFeeBalance|formatFeeAggregate|formatBillingAmounts|formatInvoiceTotalsByCurrency)$/;
const CURRENCY_ARGUMENT = new Map([
  ['formatCurrency', 1],
  ['formatMoney', 1],
  ['formatAmount', 1],
  ['formatStoredFeeMoney', 1],
  ['formatStoredFeeBalance', 2],
]);
const BASELINE_PROVENANCE = `# R120 detector expansion (INV-MONEY-001, INV-VERIFY-011):
# bare-call coverage previously existed; literal second arguments and JSX
# currency literals were newly made visible. Five InvoiceDetail literals were
# removed before this baseline; the remaining residue is detector debt to drive
# down, never a reason to re-baseline a future increase. The legacy bare-call
# baseline was 58; AST parsing no longer counts four examples inside comments.
# Final adversarial review also covered alternate money helpers, i18n options,
# JSX string expressions/entities/nesting, and amount-before-code rendering;
# those newly visible sites are detector debt, not product regressions.\n`;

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

/** Call sites of formatCurrency() that pass no currency. */
export function bareCallsIn(src, scriptKind = ts.ScriptKind.TSX) {
  const sourceFile = parseSource(src, scriptKind);
  const out = [];
  walkAst(sourceFile, (node) => {
    const name = formatterName(node);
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

/** Calls whose second argument invents a unit instead of reading one. */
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
    for (const argument of node.arguments.slice(1)) {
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
  ['formatCurrencyCompact(x)', 0, 0, 0],
  ['myFormatCurrency(x)', 0, 0, 0],
  ['formatCurrency(a); formatCurrency(b, c); formatCurrency(d)', 2, 0, 0],
  ['new Intl.NumberFormat("en-US", { style: "currency", currency: "KES" }).format(amount)', 0, 1, 0],
  ['new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount)', 0, 0, 0],
  ['Intl.NumberFormat("en-US", { currency: `USD` }).format(amount)', 0, 1, 0],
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
  ['<span>€&nbsp;{amount}</span>', 0, 0, 1],
  ['<span>{amount} £</span>', 0, 0, 1],
  ['<span>{`$${amount}`}</span>', 0, 0, 1],
  ['<span>{"$" + amount}</span>', 0, 0, 1],
  ['<span>{/* note */} KES {amount}</span>', 0, 0, 1],
  ['<span>All {students.length} students</span>', 0, 0, 0],
  ['<span>{row.currency} {row.amount}</span>', 0, 0, 0],
  ['const example = "KES {amount}";', 0, 0, 0],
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
    if (bad) process.exit(1);
    console.log(`PASS: ${SELFTEST.length} selftest cases`);
    return;
  }

  const files = walk(ROOT, []);
  const tsxFiles = files.filter((file) => file.endsWith('.tsx'));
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

  const bareHits = [];
  const literalHits = [];
  const jsxHits = [];
  for (const f of files) {
    const src = readFileSync(f, 'utf8');
    const scriptKind = f.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
    for (const line of bareCallsIn(src, scriptKind)) bareHits.push(`${f}:${line}`);
    for (const line of literalCurrencyCallsIn(src, scriptKind)) literalHits.push(`${f}:${line}`);
    if (f.endsWith('.tsx')) {
      for (const line of jsxCurrencyLiteralsIn(src, scriptKind)) jsxHits.push(`${f}:${line}`);
    }
  }

  const counts = {
    bare_calls: bareHits.length,
    literal_currency_args: literalHits.length,
    jsx_currency_literals: jsxHits.length,
  };

  if (process.argv.includes('--update')) {
    writeFileSync(
      BASELINE_FILE,
      `${BASELINE_PROVENANCE}${Object.entries(counts)
        .map(([name, count]) => `${name}=${count}`)
        .join('\n')}\n`,
    );
    console.log(
      `baseline updated -> bare=${counts.bare_calls}, literal-arg=${counts.literal_currency_args}, JSX-literal=${counts.jsx_currency_literals}`,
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

  const regressions = [
    ['bare money-formatter call', bareHits, 'bare_calls'],
    ['hardcoded formatCurrency argument', literalHits, 'literal_currency_args'],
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
  const improved = Object.keys(counts).some((name) => counts[name] < baseline[name]);
  console.log(
    improved
      ? 'PASS (improved — tighten with: node scripts/check-portal-money-currency.mjs --update)'
      : 'PASS',
  );
}

main();
