#!/usr/bin/env node
/**
 * The money Semgrep rules must match money as this codebase actually spells it.
 *
 * `brightpath-no-parsefloat-on-money` was written as
 *   parseFloat\(\s*\w*(amount|price|fee|balance|total)
 * and `\w*` cannot cross a `.` or a `[`. So `parseFloat(invoice.amount)` and
 * `parseFloat(row['total'])` — the DOMINANT spellings — never matched, and the
 * rule reported clean over precisely the code it exists to find. The ratchet
 * counted its zero findings as compliance.
 *
 * A rule that cannot match its own subject is worse than no rule: it is a
 * green light. This asserts the patterns against real spellings, with no
 * Semgrep binary required, so the blindness cannot return quietly.
 *
 * Usage:
 *   node scripts/check-semgrep-money-patterns.mjs
 *   node scripts/check-semgrep-money-patterns.mjs --selftest
 */
import { readFileSync } from 'node:fs';

const RULES_FILE = '.claude/semgrep/brightpath-invariants.yml';
// INV-VERIFY-002: fixtures are the corpus this detector walks. If they are
// accidentally deleted, an empty evaluate() must not certify the regexes.
const MIN_CASES = 54;
const REQUIRED_RULE_PATHS = new Map([
  [
    'brightpath-no-float-money',
    ['backend/src', 'backend/prisma', 'apps/portal/src', 'supabase/functions'],
  ],
  [
    'brightpath-no-parsefloat-on-money',
    ['backend/src', 'apps/portal/src', 'supabase/functions'],
  ],
  [
    'brightpath-no-ieee-money-conversion',
    ['backend/src', 'apps/portal/src', 'supabase/functions'],
  ],
  [
    'brightpath-no-money-arithmetic-after-display-conversion',
    ['apps/portal/src'],
  ],
  [
    'brightpath-no-money-storage-after-display-conversion',
    ['apps/portal/src'],
  ],
]);

function ruleBlockFor(yaml, ruleId) {
  const lines = yaml.split('\n');
  const start = lines.findIndex((line) => line.trim() === `- id: ${ruleId}`);
  if (start === -1) return null;
  let end = lines.length;
  for (let index = start + 1; index < lines.length; index += 1) {
    if (/^\s{2}- id:/.test(lines[index])) {
      end = index;
      break;
    }
  }
  return lines.slice(start, end).join('\n');
}

/** Exact include roots declared for a rule; an absent list is not all paths. */
export function includePathsFor(yaml, ruleId) {
  const block = ruleBlockFor(yaml, ruleId);
  if (block === null) return null;
  const match = block.match(/^\s*include:\s*\[(.*)\]\s*$/m);
  if (!match) return [];
  return [...match[1].matchAll(/["']([^"']+)["']/g)].map((entry) => entry[1]);
}

export function scopeFailuresFor(yaml) {
  const failures = [];
  for (const [ruleId, required] of REQUIRED_RULE_PATHS) {
    const includes = includePathsFor(yaml, ruleId);
    if (includes === null) {
      failures.push(`rule ${ruleId} not found while checking path scope`);
      continue;
    }
    for (const root of required) {
      if (!includes.includes(root)) {
        failures.push(`${ruleId} paths.include does not cover ${root}`);
      }
    }
  }
  return failures;
}

/**
 * Pull the `pattern-regex` lines belonging to one rule id out of the YAML.
 * Deliberately textual: adding a YAML parser dependency to a guard that exists
 * because of a silent regex hole would be its own kind of risk.
 */
export function patternsFor(yaml, ruleId) {
  const block = ruleBlockFor(yaml, ruleId);
  if (block === null) return null;
  const lines = block.split('\n');
  const out = [];
  for (let i = 1; i < lines.length; i += 1) {
    const m = lines[i].match(/^\s*- pattern(-not)?-regex:\s*'(.*)'\s*$/);
    if (m) out.push({ negated: !!m[1], source: m[2] });
  }
  return out;
}

/** Semgrep's `patterns:` is an AND of the positive and negated regexes. */
export function matches(patterns, code) {
  if (!patterns || patterns.length === 0) return false;
  let sawPositive = false;
  for (const p of patterns) {
    // The YAML carries \x27 / \x22 escapes for quotes; JS RegExp understands
    // them directly.
    const re = new RegExp(p.source);
    if (p.negated) {
      if (re.test(code)) return false;
    } else {
      sawPositive = true;
      if (!re.test(code)) return false;
    }
  }
  return sawPositive;
}

/**
 * Each case is a line of code and whether the named rule must flag it.
 * The MUST-MATCH set is the spelling that actually appears in this repo.
 */
const CASES = [
  // R120-16: `!` and `?` sit between the identifier and the colon, and the
  // pattern demanded the colon immediately. 51 live backend fields spell money
  // this way — and every fixture below this line avoided both spellings, so the
  // meta-gate certified a rule that could not see its own dominant subject.
  { rule: 'brightpath-no-float-money', code: 'totalAmount!: number;', want: true },
  { rule: 'brightpath-no-float-money', code: 'amount?: number;', want: true },
  { rule: 'brightpath-no-float-money', code: '  balance! : number;', want: true },
  { rule: 'brightpath-no-float-money', code: 'studentCount!: number;', want: false },

  {
    rule: 'brightpath-no-parsefloat-on-money',
    want: true,
    code: 'const v = parseFloat(invoice.amount);',
    why: 'property access — the spelling the rule was blind to',
  },
  {
    rule: 'brightpath-no-parsefloat-on-money',
    want: true,
    code: 'estimatedCost: parseFloat(e.target.value) || 0,',
    why: 'money name on an object-property assignment target',
  },
  {
    rule: 'brightpath-no-parsefloat-on-money',
    want: true,
    code: 'balance = parseFloat(input.value);',
    why: 'money name on an assignment target',
  },
  {
    rule: 'brightpath-no-parsefloat-on-money',
    want: true,
    code: "const v = parseFloat(row['total']);",
    why: 'bracket access',
  },
  {
    rule: 'brightpath-no-parsefloat-on-money',
    want: true,
    code: 'const v = parseFloat(String(payment.amount));',
    why: 'String() wrapper, as the money helpers write it',
  },
  {
    rule: 'brightpath-no-parsefloat-on-money',
    want: true,
    code: 'const v = parseFloat(totalAmount);',
    why: 'bare identifier — the only form that ever matched',
  },
  {
    rule: 'brightpath-no-parsefloat-on-money',
    want: false,
    code: 'const n = parseFloat(studentCount);',
    why: 'a counter is not money',
  },
  {
    rule: 'brightpath-no-parsefloat-on-money',
    want: false,
    code: 'const n = parseFloat(bytesTotalSize);',
    why: 'a byte size is not money',
  },
  {
    rule: 'brightpath-no-parsefloat-on-money',
    want: false,
    code: 'const v = parseFloat(x); // justified: not a monetary field',
    why: 'an explicitly justified call',
  },
  {
    rule: 'brightpath-no-parsefloat-on-money',
    want: false,
    code: 'const s = formatCurrency(invoice.amount);',
    why: 'not a parseFloat call at all',
  },

  // The SECOND money rule was shipped with no case exercising it at all, so
  // its own blindness — a money root anchored to the START of the identifier —
  // survived the gate that exists to catch exactly that.
  {
    rule: 'brightpath-no-float-money',
    want: true,
    code: '  totalAmount: number;',
    why: 'money root as a SUFFIX — the spelling the rule could not see',
  },
  {
    rule: 'brightpath-no-float-money',
    want: true,
    code: '  refundAmount: number;',
    why: 'suffix root, camelCase',
  },
  {
    rule: 'brightpath-no-float-money',
    want: true,
    code: '  total_amount: number;',
    why: 'suffix root, snake_case — the wire spelling',
  },
  {
    rule: 'brightpath-no-float-money',
    want: true,
    code: '  amount: number;',
    why: 'the bare root that always matched',
  },
  {
    rule: 'brightpath-no-float-money',
    want: false,
    code: '  studentCount: number;',
    why: 'a counter is not money',
  },
  {
    rule: 'brightpath-no-float-money',
    want: false,
    code: '  totalRecords: number;',
    why: 'a record count is not money',
  },
  {
    rule: 'brightpath-no-float-money',
    want: false,
    code: '  totalAmount: number; // justified: already integer minor units',
    why: 'an explicitly justified field',
  },
  {
    rule: 'brightpath-no-float-money',
    want: false,
    code: '  amount: string;',
    why: 'money kept as a string is the CORRECT shape',
  },
  {
    rule: 'brightpath-no-float-money',
    want: true,
    code: '  estimatedMonthlyCost: number;',
    why: 'money projected under a cost noun is still money',
  },
  {
    rule: 'brightpath-no-float-money',
    want: true,
    code: '  totalInvoiced: number;',
    why: 'API projection names carry the Decimal identity beyond column names',
  },
  {
    rule: 'brightpath-no-float-money',
    want: false,
    code: '  collectionRate: number;',
    why: 'a dimensionless collection percentage is not money',
  },
  {
    rule: 'brightpath-no-float-money',
    want: false,
    code: '  paidInvoices: number;',
    why: 'a plural invoice-status field is a row count, not invoice money',
  },
  {
    rule: 'brightpath-no-float-money',
    want: false,
    code: '  invoices: number;',
    why: 'a bare plural invoice noun is still a row count',
  },
  {
    rule: 'brightpath-no-float-money',
    want: false,
    code: '  invoiceWrites: number;',
    why: 'a write-operation counter is not invoice money',
  },

  // R124: exact Decimal arithmetic was followed by an unchecked IEEE
  // conversion at several live response and writer boundaries. The old pair
  // of money rules only covered declarations and parseFloat(), so Number(),
  // Math.round(), and Decimal.toNumber() could silently reintroduce the same
  // defect class while the invariant ratchet stayed at zero.
  {
    rule: 'brightpath-no-ieee-money-conversion',
    want: true,
    code: 'amount: Number(payment.amount),',
    why: 'money-named assignment and money property source',
  },
  {
    rule: 'brightpath-no-ieee-money-conversion',
    want: true,
    code: 'const value = Number(row.total_amount ?? row.amount ?? 0);',
    why: 'money property inside a Number expression',
  },
  {
    rule: 'brightpath-no-ieee-money-conversion',
    want: true,
    code: 'const providerAmount = Number(BigInt(integerText));',
    why: 'money-named assignment even when the local source alias is generic',
  },
  {
    rule: 'brightpath-no-ieee-money-conversion',
    want: true,
    code: 'const roundedFee = Math.round(raw * 100) / 100;',
    why: 'money-named Math.round assignment',
  },
  {
    rule: 'brightpath-no-ieee-money-conversion',
    want: true,
    code: 'return requestedAmount.toNumber();',
    why: 'Decimal money identifier converted to IEEE',
  },
  {
    rule: 'brightpath-no-ieee-money-conversion',
    want: true,
    code: 'return (await sumNetCompletedPaymentsExact(prisma, args)).toNumber();',
    why: 'money-returning call converted to IEEE',
  },
  {
    rule: 'brightpath-no-ieee-money-conversion',
    want: true,
    code: 'const total = decimal(invoice.amount)\n  .minus(invoice.amount_paid)\n  .toNumber();',
    why: 'formatter-style multiline Decimal chain',
  },
  {
    rule: 'brightpath-no-ieee-money-conversion',
    want: false,
    code: 'const amount = Number(minor) / 100; // justified: bounded presentation only',
    why: 'reviewed inline boundary conversion',
  },
  {
    rule: 'brightpath-no-ieee-money-conversion',
    want: false,
    code: 'const limit = Number(query.limit) || 25;',
    why: 'pagination is not money',
  },
  {
    rule: 'brightpath-no-ieee-money-conversion',
    want: false,
    code: 'const port = Number(process.env.SMTP_PORT ?? 587);',
    why: 'an environment port is not money',
  },
  {
    rule: 'brightpath-no-ieee-money-conversion',
    want: false,
    code: 'const avgDays = decimal(rawDays).toNumber();',
    why: 'a duration is not money',
  },
  {
    rule: 'brightpath-no-ieee-money-conversion',
    want: false,
    code: 'const totalRecords = Number(row.total_records);',
    why: 'a total record count is not money',
  },
  {
    rule: 'brightpath-no-ieee-money-conversion',
    want: false,
    code: 'const totalEvents = formatNumber(eventRows.length);',
    why: 'a total event count is not money',
  },
  {
    rule: 'brightpath-no-ieee-money-conversion',
    want: false,
    code: 'const total = Number(attendance.total);',
    why: 'a bare attendance total is not money',
  },
  {
    rule: 'brightpath-no-ieee-money-conversion',
    want: true,
    code: 'const paymentPercentage = Math.round((paid / invoiced) * 100);',
    why: 'a dimensionless result still must derive from money without IEEE arithmetic',
  },
  {
    rule: 'brightpath-no-ieee-money-conversion',
    want: false,
    code: 'const amountChart = exactMoneyDisplayNumber(amount);',
    why: 'a reviewed exact-money presentation helper is not Number()',
  },
  {
    rule: 'brightpath-no-ieee-money-conversion',
    want: false,
    code: 'total_points: Number(assignment.total_points),',
    why: 'assessment points are not money',
  },
  {
    rule: 'brightpath-no-ieee-money-conversion',
    want: false,
    code: 'const marks = raw == null ? undefined\n  : Number(raw);',
    why: 'a multiline ternary separator is not a money-named assignment',
  },
  {
    rule: 'brightpath-no-ieee-money-conversion',
    want: false,
    code: 'const year = raw == null ? undefined : Number(raw);',
    why: 'undefined contains the letters fine but is not a money identifier',
  },
  {
    rule: 'brightpath-no-ieee-money-conversion',
    want: false,
    code: 'Math.round(collectionRate * 10) / 10;',
    why: 'a dimensionless collection percentage is not money',
  },
  {
    rule: 'brightpath-no-ieee-money-conversion',
    want: false,
    code: 'Number(row.total_invoices) || 0;',
    why: 'a plural invoice row count is not invoice money',
  },
  {
    rule: 'brightpath-no-ieee-money-conversion',
    want: true,
    code: 'const installment = (Number(totalAmount) / installmentsCount).toFixed(2);',
    why: 'a counter elsewhere on the line cannot suppress a real money conversion',
  },
  {
    rule: 'brightpath-no-ieee-money-conversion',
    want: true,
    code: 'totalInvoiced: totalInvoiced.toNumber(),',
    why: 'invoice projection converted after exact Decimal aggregation',
  },
  {
    rule: 'brightpath-no-ieee-money-conversion',
    want: true,
    code: 'revenue: totalCollected.toNumber(),',
    why: 'revenue/collected aliases do not erase monetary identity',
  },
  {
    rule: 'brightpath-no-ieee-money-conversion',
    want: true,
    code: 'const estimatedMonthlyCost = Math.round(raw * 100) / 100;',
    why: 'a cost projection cannot be rounded through IEEE arithmetic',
  },
  {
    rule: 'brightpath-no-ieee-conversion-in-money-context',
    want: true,
    code: 'const parsed = Number(value);',
    why: 'generic alias in a money-focused module',
  },
  {
    rule: 'brightpath-no-ieee-conversion-in-money-context',
    want: true,
    code: 'const rounded = Math.round(input);',
    why: 'generic rounded alias in a money-focused module',
  },
  {
    rule: 'brightpath-no-ieee-conversion-in-money-context',
    want: true,
    code: 'return decimal(value).toNumber();',
    why: 'generic Decimal conversion in a money-focused module',
  },
  {
    rule: 'brightpath-no-ieee-conversion-in-money-context',
    want: false,
    code: 'const exponent = Number(raw); // justified: dimensionless exponent',
    why: 'reviewed dimensionless conversion',
  },
  {
    rule: 'brightpath-no-money-storage-after-display-conversion',
    want: true,
    code: 'const actualRevenue = exactMoneyDisplayNumber(exactRevenue) ?? 0;',
    why: 'an authoritative revenue alias must not become a presentation number',
  },
  {
    rule: 'brightpath-no-money-storage-after-display-conversion',
    want: false,
    code: 'const actualRevenueChart = exactMoneyDisplayNumber(exactRevenue) ?? 0;',
    why: 'a separately named terminal chart projection is presentation-only',
  },
];

export function evaluate(yaml) {
  const failures = [];
  for (const c of CASES) {
    const patterns = patternsFor(yaml, c.rule);
    if (!patterns) {
      failures.push(`rule ${c.rule} not found in ${RULES_FILE}`);
      continue;
    }
    const got = matches(patterns, c.code);
    if (got !== c.want) {
      failures.push(
        `${c.rule} ${c.want ? 'must match' : 'must NOT match'} ${JSON.stringify(c.code)} (${c.why})`,
      );
    }
  }
  return failures;
}

export function selftest() {
  const failures = [];
  // The extractor must find patterns, or every case above passes vacuously.
  const sample = [
    '  - id: sample-rule',
    '    patterns:',
    "      - pattern-regex: 'foo\\(bar'",
    "      - pattern-not-regex: 'skip'",
    '  - id: next-rule',
  ].join('\n');
  const p = patternsFor(sample, 'sample-rule');
  if (!p || p.length !== 2) failures.push('extractor did not read both patterns');
  if (p && p[1] && !p[1].negated) failures.push('extractor lost the negation');
  if (p && !matches(p, 'foo(bar')) failures.push('AND-of-patterns rejected a match');
  if (p && matches(p, 'foo(bar) // skip')) {
    failures.push('negated pattern did not suppress');
  }
  if (patternsFor(sample, 'absent-rule') !== null) {
    failures.push('a missing rule must be reported, not treated as empty');
  }
  const scoped = [
    '  - id: brightpath-no-float-money',
    '    paths:',
    '      include: ["backend/src", "backend/prisma", "apps/portal/src", "supabase/functions"]',
    '  - id: brightpath-no-parsefloat-on-money',
    '    paths:',
    '      include: ["backend/src", "apps/portal/src", "supabase/functions"]',
    '  - id: brightpath-no-ieee-money-conversion',
    '    paths:',
    '      include: ["backend/src", "apps/portal/src", "supabase/functions"]',
    '  - id: brightpath-no-money-arithmetic-after-display-conversion',
    '    paths:',
    '      include: ["apps/portal/src"]',
    '  - id: brightpath-no-money-storage-after-display-conversion',
    '    paths:',
    '      include: ["apps/portal/src"]',
  ].join('\n');
  if (scopeFailuresFor(scoped).length !== 0) {
    failures.push('the complete declared money-rule scope was rejected');
  }
  const narrowed = scoped.replaceAll(', "apps/portal/src", "supabase/functions"', '');
  if (scopeFailuresFor(narrowed).length !== 6) {
    failures.push('narrowing all three rules did not expose all six missing surfaces');
  }
  return failures;
}

function main() {
  if (CASES.length < MIN_CASES) {
    console.error(
      `FAIL: audited only ${CASES.length} money-spelling blocks (floor ${MIN_CASES})`,
    );
    process.exit(1);
  }
  const yaml = readFileSync(RULES_FILE, 'utf8');
  // INV-VERIFY-001/011: `--selftest` must exercise the shipped patterns, not
  // only the YAML extractor around them. Otherwise the `amount!:`/`amount?:`
  // fixtures can fail while the advertised self-test stays green.
  const selfFailures = [...selftest(), ...evaluate(yaml), ...scopeFailuresFor(yaml)];
  if (selfFailures.length > 0) {
    console.error('FAIL: money-pattern selftest failed —');
    selfFailures.forEach((f) => console.error(`  ${f}`));
    process.exit(1);
  }
  if (process.argv.includes('--selftest')) {
    console.log(
      `PASS: pattern extractor + ${CASES.length} shipped money-spelling selftest cases`,
    );
    return;
  }

  console.log(
    `PASS: ${CASES.length} money-spelling cases match the shipped Semgrep patterns`,
  );
}

if (import.meta.url === `file://${process.argv[1]}`) main();
