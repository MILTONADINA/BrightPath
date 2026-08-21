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

/**
 * Pull the `pattern-regex` lines belonging to one rule id out of the YAML.
 * Deliberately textual: adding a YAML parser dependency to a guard that exists
 * because of a silent regex hole would be its own kind of risk.
 */
export function patternsFor(yaml, ruleId) {
  const lines = yaml.split('\n');
  const start = lines.findIndex((l) => l.trim() === `- id: ${ruleId}`);
  if (start === -1) return null;
  const out = [];
  for (let i = start + 1; i < lines.length; i += 1) {
    if (/^\s{2}- id:/.test(lines[i])) break;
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
  {
    rule: 'brightpath-no-parsefloat-on-money',
    want: true,
    code: 'const v = parseFloat(invoice.amount);',
    why: 'property access — the spelling the rule was blind to',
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
  return failures;
}

function main() {
  const selfFailures = selftest();
  if (selfFailures.length > 0) {
    console.error('FAIL: pattern-extractor selftest failed —');
    selfFailures.forEach((f) => console.error(`  ${f}`));
    process.exit(1);
  }
  if (process.argv.includes('--selftest')) {
    console.log('PASS: pattern-extractor selftest');
    return;
  }

  const yaml = readFileSync(RULES_FILE, 'utf8');
  const failures = evaluate(yaml);
  if (failures.length > 0) {
    console.error(
      'FAIL: a money Semgrep rule cannot match money as this repo spells it —',
    );
    failures.forEach((f) => console.error(`  ${f}`));
    console.error(
      '  A rule blind to its own subject reports zero findings and the ratchet\n' +
        '  counts that as compliance.',
    );
    process.exit(1);
  }
  console.log(
    `PASS: ${CASES.length} money-spelling cases match the shipped Semgrep patterns`,
  );
}

if (import.meta.url === `file://${process.argv[1]}`) main();
