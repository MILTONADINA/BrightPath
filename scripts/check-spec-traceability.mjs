#!/usr/bin/env node
/**
 * Spec-driven development, enforced.
 *
 * `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` is the loop's source of
 * truth: every rule it enforces is a numbered, normative clause, and every
 * clause declares what enforces it. This gate makes that a fact rather than an
 * intention, in BOTH directions:
 *
 *   spec -> code   every clause's `Enforced by:` reference resolves to a gate
 *                  that exists in scripts/ci-local-gates.sh, or a file that
 *                  exists on disk, or the literal UNENFORCED.
 *   code -> spec   every gate in scripts/ci-local-gates.sh is cited by at
 *                  least one clause. A gate with no clause cannot be reviewed:
 *                  nothing says which guarantee it exists to protect, so a
 *                  weakened gate is indistinguishable from a narrowed one.
 *
 * And it ratchets the honesty of the spec itself. `UNENFORCED` is an allowed,
 * visible admission of debt — but the ratchet records the enforcement STATE OF
 * EACH CLAUSE, not a count. A count conflates two opposite things: downgrading
 * an enforced clause (a regression, and the cheap way to satisfy this gate) and
 * adding a new clause for a shape that genuinely is not mechanically checkable
 * yet (the SPECIFY step working as intended). So:
 *   - a clause that WAS enforced may never become UNENFORCED;
 *   - a clause that existed may never disappear (retire it with SUPERSEDED BY);
 *   - a NEW clause may arrive in either state, and is reported either way.
 *
 * Usage:
 *   node scripts/check-spec-traceability.mjs
 *   node scripts/check-spec-traceability.mjs --update
 *   node scripts/check-spec-traceability.mjs --selftest
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const SPEC_FILE = 'docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md';
const GATES_FILE = 'scripts/ci-local-gates.sh';
const BASELINE_FILE = 'scripts/.spec-unenforced-baseline';

/**
 * A walk that finds nothing is not a pass (INV-VERIFY-002). These floors sit
 * just under the measured values so a parser regression reports FAIL rather
 * than silently certifying an empty corpus.
 */
const MIN_CLAUSES = 45;
const MIN_GATES = 40;

const CLAUSE_HEADING = /^###\s+(INV-[A-Z]+-\d{3})\s+—\s+(.+?)\s*$/;
const SUPERSEDED = /^\*\*SUPERSEDED BY\s+(INV-[A-Z]+-\d{3})\*\*/;

/** Clause blocks, in document order. */
export function parseClauses(md) {
  const lines = md.split('\n');
  const out = [];
  let current = null;
  for (const line of lines) {
    const heading = line.match(CLAUSE_HEADING);
    if (heading) {
      if (current) out.push(current);
      current = { id: heading[1], title: heading[2], body: [] };
      continue;
    }
    // Any other h1/h2/h3 ends the clause body.
    if (current && /^#{1,3}\s/.test(line)) {
      out.push(current);
      current = null;
      continue;
    }
    if (current) current.body.push(line);
  }
  if (current) out.push(current);
  return out.map((c) => ({ ...c, body: c.body.join('\n') }));
}

/** The `**Enforced by:**` value of a clause, or null when the field is absent. */
export function enforcedBy(body) {
  // Deliberately NOT multiline-anchored: with /m, `$` matches an end of LINE,
  // so the lazy group stopped at the first newline and a two-line reference
  // lost its second gate. Run to the next bold field or the end of the body.
  const m = body.match(/\*\*Enforced by:\*\*\s*([\s\S]*?)(?=\n\*\*[A-Z]|\n\n|$)/);
  return m ? m[1].trim() : null;
}

/**
 * Gate ids referenced anywhere in a string: `[39]`, `[7b]`, `[34b]`.
 * Deliberately loose about the surrounding prose — the reference is the token,
 * not the sentence it sits in (INV-VERIFY-011: no house-style assumptions).
 */
export function gateRefs(text) {
  return [...text.matchAll(/\[(\d+[a-z]?)\]/g)].map((m) => m[1]);
}

/** Repo-relative paths referenced in backticks that look like real files. */
export function pathRefs(text) {
  return [...text.matchAll(/`([A-Za-z0-9_./-]+\.(?:mjs|sh|ts|js|md|yml|yaml))`/g)]
    .map((m) => m[1])
    .filter((p) => p.includes('/'));
}

/** A clause is UNENFORCED when it says so, whatever else it also mentions. */
export function isUnenforced(text) {
  return /\bUNENFORCED\b/.test(text);
}

/** Gate ids declared by the gate script, e.g. `hr; echo "[34b] ..."`. */
export function parseGateIds(sh) {
  return [
    ...sh.matchAll(/^hr;\s*echo\s+"\[(\d+[a-z]?)\]/gm),
  ].map((m) => m[1]);
}

// ---------------------------------------------------------------------------
// Selftest — the classifier must be proven able to say NO (INV-VERIFY-001).
// ---------------------------------------------------------------------------
const SELFTEST = [
  {
    name: 'a clause heading is parsed with its id and title',
    run: () => {
      const c = parseClauses('### INV-MONEY-001 — Money MUST carry a currency\nbody\n');
      return c.length === 1 && c[0].id === 'INV-MONEY-001' && c[0].body.includes('body');
    },
  },
  {
    name: 'a malformed clause id is not parsed as a clause',
    run: () => parseClauses('### INV-money-1 — lowercase and short\n').length === 0,
  },
  {
    name: 'a following heading ends the clause body',
    run: () => {
      const c = parseClauses(
        '### INV-A-001 — one\nmine\n## Other\nnot mine\n',
      );
      return c.length === 1 && !c[0].body.includes('not mine');
    },
  },
  {
    name: 'Enforced by is read, and its absence is detected',
    run: () =>
      enforcedBy('**Normative:** x\n**Enforced by:** gate `[9]`') === 'gate `[9]`' &&
      enforcedBy('**Normative:** x') === null,
  },
  {
    // The bug this case exists for: with /m the lazy group stopped at the
    // first newline, so gate [38] on the second line was never seen and the
    // gate reported "enforced by no clause" for a gate that WAS cited.
    name: 'a multi-line Enforced by keeps every reference on every line',
    run: () => {
      const v = enforcedBy(
        '**Enforced by:** gate `[8]`,\nwith the patterns proven by\n`scripts/x.mjs` (gate `[38]`)\n\n**Next:** y',
      );
      const refs = gateRefs(v ?? '');
      return refs.includes('8') && refs.includes('38');
    },
  },
  {
    name: 'gate refs are found including suffixed ids',
    run: () => {
      const r = gateRefs('gates `[7]`, `[7b]` and `[34b]`');
      return r.length === 3 && r.includes('7b') && r.includes('34b');
    },
  },
  {
    name: 'UNENFORCED wins even when a gate is also mentioned',
    run: () =>
      isUnenforced('`UNENFORCED` — gate `[12]` covers part of it') === true &&
      isUnenforced('gate `[12]`') === false,
  },
  {
    name: 'path refs pick up scripts but not bare words',
    run: () => {
      const r = pathRefs('`scripts/check-gate-floors.mjs` and `UNENFORCED`');
      return r.length === 1 && r[0] === 'scripts/check-gate-floors.mjs';
    },
  },
  {
    name: 'gate ids are parsed from the gate script shape',
    run: () => {
      const ids = parseGateIds('hr; echo "[1] a"\necho "[99] not a gate header"\nhr; echo "[15a] b"\n');
      return ids.length === 2 && ids[0] === '1' && ids[1] === '15a';
    },
  },
];

function selftest() {
  let bad = 0;
  for (const t of SELFTEST) {
    let ok = false;
    try {
      ok = t.run() === true;
    } catch (error) {
      ok = false;
      console.error(`SELFTEST THREW: ${t.name}: ${error.message}`);
    }
    if (!ok) {
      console.error(`SELFTEST FAILED: ${t.name}`);
      bad += 1;
    }
  }
  if (bad) process.exit(1);
  console.log(`PASS: ${SELFTEST.length} selftest cases`);
}

function main() {
  if (process.argv.includes('--selftest')) return selftest();

  if (!existsSync(SPEC_FILE)) {
    console.error(`FAIL: ${SPEC_FILE} is missing — the spec IS the gate's subject.`);
    process.exit(1);
  }
  const md = readFileSync(SPEC_FILE, 'utf8');
  const sh = readFileSync(GATES_FILE, 'utf8');

  const clauses = parseClauses(md);
  const gateIds = parseGateIds(sh);

  if (clauses.length < MIN_CLAUSES) {
    console.error(
      `FAIL: parsed only ${clauses.length} clauses (floor ${MIN_CLAUSES}) — the spec shrank or the parser broke.`,
    );
    process.exit(1);
  }
  if (gateIds.length < MIN_GATES) {
    console.error(
      `FAIL: parsed only ${gateIds.length} gates (floor ${MIN_GATES}) — ${GATES_FILE} shrank or the parser broke.`,
    );
    process.exit(1);
  }

  const problems = [];

  // --- Clause integrity -----------------------------------------------------
  const seen = new Map();
  let unenforced = 0;
  const citedGates = new Set();
  const enforcedIds = new Set();
  const unenforcedIds = new Set();

  for (const clause of clauses) {
    if (seen.has(clause.id)) {
      problems.push(`${clause.id} is defined twice — clause ids are stable and unique.`);
    }
    seen.set(clause.id, clause);

    if (SUPERSEDED.test(clause.body)) continue;

    if (!/^\*\*Normative:\*\*/m.test(clause.body)) {
      problems.push(`${clause.id} has no **Normative:** statement — a clause must say MUST or MUST NOT.`);
    }

    const enforcement = enforcedBy(clause.body);
    if (!enforcement) {
      problems.push(`${clause.id} has no **Enforced by:** line.`);
      continue;
    }

    for (const g of gateRefs(enforcement)) citedGates.add(g);

    if (isUnenforced(enforcement)) {
      unenforced += 1;
      unenforcedIds.add(clause.id);
      continue;
    }
    enforcedIds.add(clause.id);

    const gates = gateRefs(enforcement);
    const paths = pathRefs(enforcement);
    if (gates.length === 0 && paths.length === 0) {
      problems.push(
        `${clause.id} declares enforcement but names neither a gate nor a path: "${enforcement.slice(0, 80)}"`,
      );
      continue;
    }
    for (const g of gates) {
      if (!gateIds.includes(g)) {
        problems.push(`${clause.id} cites gate [${g}], which ${GATES_FILE} does not define.`);
      }
    }
    for (const p of paths) {
      if (!existsSync(p)) {
        problems.push(`${clause.id} cites ${p}, which does not exist.`);
      }
    }
  }

  // --- Every gate must have a clause ---------------------------------------
  for (const g of gateIds) {
    if (!citedGates.has(g)) {
      problems.push(
        `gate [${g}] is enforced by no clause — add one to ${SPEC_FILE} saying which guarantee it protects.`,
      );
    }
  }

  // --- The enforcement-state ratchet ---------------------------------------
  const state = { enforced: [...enforcedIds].sort(), unenforced: [...unenforcedIds].sort() };
  if (process.argv.includes('--update')) {
    writeFileSync(BASELINE_FILE, `${JSON.stringify(state, null, 2)}\n`);
    console.log(
      `baseline updated -> ${state.enforced.length} enforced, ${state.unenforced.length} unenforced`,
    );
    return;
  }

  let baseline = null;
  try {
    baseline = JSON.parse(readFileSync(BASELINE_FILE, 'utf8'));
  } catch {
    baseline = null;
  }
  if (!baseline || !Array.isArray(baseline.enforced)) {
    problems.push(
      `${BASELINE_FILE} is missing or not the { enforced, unenforced } shape — seed it with --update.`,
    );
  } else {
    const known = new Set([...baseline.enforced, ...baseline.unenforced]);
    for (const id of baseline.enforced) {
      if (unenforcedIds.has(id)) {
        problems.push(
          `${id} was ENFORCED and is now UNENFORCED. A clause may gain enforcement, never lose it — restore the check or supersede the clause.`,
        );
      }
    }
    for (const id of known) {
      if (!seen.has(id)) {
        problems.push(
          `${id} has disappeared from the spec. Clause ids are stable — retire a clause with "**SUPERSEDED BY <id>**", never by deleting it.`,
        );
      }
    }
    const newlyEnforced = [...enforcedIds].filter((id) => baseline.unenforced.includes(id));
    const brandNew = [...seen.keys()].filter((id) => !known.has(id));
    if (newlyEnforced.length) {
      console.log(`  newly enforced: ${newlyEnforced.join(', ')}`);
    }
    if (brandNew.length) {
      console.log(`  new clauses this round: ${brandNew.join(', ')}`);
    }
  }

  console.log(
    `spec traceability: ${clauses.length} clauses, ${gateIds.length} gates, ` +
      `${unenforced} UNENFORCED`,
  );
  if (problems.length) {
    console.error('FAIL:');
    for (const p of problems) console.error(`  ${p}`);
    process.exit(1);
  }
  console.log('PASS');
}

main();
