// INV-VERIFY-201 planted fixtures for scripts/check-row-credit-contradictions.mjs:
// a crediting test title and a NOT_PROVEN title for the same requirement row may
// not stand together on one surface.

import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';

import {
  DEFAULT_ROOT,
  applyReviewed,
  extractTitles,
  main,
  scanTree,
} from './check-row-credit-contradictions.mjs';
import { guardRemovalProof } from './revert-proof-fixture.mjs';

function fixtureRoot(t, files) {
  const root = mkdtempSync(join(tmpdir(), 'brightpath-row-credit-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [path, body] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), body);
  }
  return root;
}

const run = (root, reviewed) => {
  const lines = [];
  const status = main(
    ['--root', root, '--unresolved', ...(reviewed ? ['--reviewed', reviewed] : [])],
    (l) => lines.push(l),
    (l) => lines.push(l)
  );
  return { status, out: lines.join('\n') };
};

const EMPTY = {
  'scripts/row-credit-contradictions.reviewed.json': '{"entries":[],"unresolved":[]}',
};

test('rule (a): a crediting describe enclosing a NOT_PROVEN it for the same row is a contradiction', (t) => {
  const root = fixtureRoot(t, {
    ...EMPTY,
    'backend/src/a/rows.spec.ts': [
      "describe('feature 03 FR-009 row proof', () => {",
      "  it('INV-CONC-002 FR-009 NOT_PROVEN (no durable contract): every route declares ZERO_OR_ONE', () => {",
      '    expect(1).toBe(1);',
      '  });',
      '});',
      '',
    ].join('\n'),
  });
  const { contradictions } = scanTree(root);
  assert.deepEqual(
    contradictions.map((c) => [c.rule, c.label, c.crediting.line, c.not_proven.line]),
    [['a', 'FR-009', 1, 2]]
  );
  const { status, out } = run(root);
  assert.equal(status, 1);
  assert.match(
    out,
    /CONTRADICTION \(a\) backend FR-009 \[feature:3\]: credits backend\/src\/a\/rows\.spec\.ts:1 <-> NOT_PROVEN backend\/src\/a\/rows\.spec\.ts:2/
  );
});

test('rule (a): a crediting it enclosed by a NOT_PROVEN describe is a contradiction; the honest pair is quiet', (t) => {
  const root = fixtureRoot(t, {
    ...EMPTY,
    'backend/src/a/enclosed.spec.ts': [
      "describe('BP-SLOT-001 US-89.3 (row NOT_PROVEN: mock order) reservations', () => {",
      "  it('BP-SLOT-001 US-89.3 a refused publish returns 409', () => {});",
      '});',
      "describe('BP-OTHER-001 FR-002 NOT_PROVEN (no PostgreSQL)', () => {",
      "  it('BP-OTHER-001 FR-002 NOT_PROVEN (no PostgreSQL): call path only', () => {});",
      '});',
    ].join('\n'),
  });
  const { contradictions } = scanTree(root);
  assert.deepEqual(
    contradictions.map((c) => [c.rule, c.label, c.crediting.line, c.not_proven.line]),
    [['a', 'US-89.3', 2, 1]]
  );
});

test('rule (b): a crediting title and a NOT_PROVEN title in a sibling file share a row key', (t) => {
  const root = fixtureRoot(t, {
    ...EMPTY,
    'backend/src/b/credit.spec.ts':
      "it('BP-ACCOUNT-STATUS-001 FR-016: every edge is enforced', () => {});\n",
    'backend/src/b/honest.spec.ts':
      "it('BP-ACCOUNT-STATUS-001 FR-016 NOT_PROVEN (edges pending owner decision)', () => {});\n",
    // feature number in the NOT_PROVEN file name joins a feature-numbered credit
    'apps/flutter/test/sync/feature57_rows_test.dart':
      "void main() {\n  test('feature 57 FR-007: sealed intent', () {});\n}\n",
    'apps/flutter/test/sync/feature57_custody_test.dart':
      "void main() {\n  group('FR-007 NOT_PROVEN '\n      '(custody ADR pending)', () {});\n}\n",
  });
  const { contradictions } = scanTree(root);
  assert.deepEqual(
    contradictions.map((c) => [
      c.rule,
      c.surface,
      c.label,
      c.keys.join(','),
      c.crediting.file,
      c.not_proven.file,
    ]),
    [
      [
        'b',
        'backend',
        'FR-016',
        'id:BP-ACCOUNT-STATUS-001',
        'backend/src/b/credit.spec.ts',
        'backend/src/b/honest.spec.ts',
      ],
      [
        'b',
        'flutter',
        'FR-007',
        'feature:57',
        'apps/flutter/test/sync/feature57_rows_test.dart',
        'apps/flutter/test/sync/feature57_custody_test.dart',
      ],
    ]
  );
});

test('non-case: the same label in different features, and the same row on another surface, are not contradictions', (t) => {
  const root = fixtureRoot(t, {
    ...EMPTY,
    'backend/src/c/f21.spec.ts': "it('feature 21 FR-012: proved', () => {});\n",
    'backend/src/c/f31.spec.ts': "it('feature 31 FR-012 NOT_PROVEN (no consumer)', () => {});\n",
    'backend/src/c/id-a.spec.ts': "it('BP-SHARED-001 feature 73 FR-015: proved', () => {});\n",
    'backend/src/c/id-b.spec.ts':
      "it('BP-SHARED-001 feature 75 FR-015 NOT_PROVEN (channel factor)', () => {});\n",
    'backend/src/c/bare.spec.ts': "it('FR-012 NOT_PROVEN (label alone names no row)', () => {});\n",
    'apps/portal/src/c/f21.test.ts':
      "it('feature 21 FR-012 NOT_PROVEN (portal half)', () => {});\n",
  });
  const { contradictions, files } = scanTree(root);
  assert.equal(files, 6);
  assert.deepEqual(contradictions, []);
  assert.equal(run(root).status, 0);
});

test('an unresolved template title is recorded UNRESOLVED and never classified; a const interpolation resolves', (t) => {
  const src = [
    "const ROW = 'BP-GRADE-001 FR-008';",
    'const NP = `NOT_PROVEN (${ROW} replay only)`;',
    'for (const route of ROUTES) {',
    '  it(`${route.label} FR-008: admits`, () => {});',
    '}',
    'it(`${ROW}: approves`, () => {});',
    "it(NP + ' tail', () => {});",
    'it(`${ROW.toUpperCase()} FR-008`, () => {});',
    "const x = /it\\('/.test('a');",
  ].join('\n');
  const titles = extractTitles(src, 'ts');
  assert.deepEqual(
    titles.map((x) => [x.line, x.title]),
    [
      [4, null],
      [6, 'BP-GRADE-001 FR-008: approves'],
      [7, 'NOT_PROVEN (BP-GRADE-001 FR-008 replay only) tail'],
      [8, null],
    ]
  );
  const dart = extractTitles(
    "const _row = 'feature 26 FR-010';\nvoid main() {\n  test('$_row: '\n      'revokes', () {});\n  test('${name} x', () {});\n}\n",
    'dart'
  );
  assert.deepEqual(
    dart.map((x) => [x.line, x.title]),
    [
      [3, 'feature 26 FR-010: revokes'],
      [5, null],
    ]
  );
  const root = fixtureRoot(t, { ...EMPTY, 'backend/src/u/u.spec.ts': src });
  const { status, out } = run(root);
  assert.match(out, /UNRESOLVED backend backend\/src\/u\/u\.spec\.ts:4 /);
  assert.match(out, /2 unresolved titles/);
  // line 6 credits FR-008 for BP-GRADE-001 and line 7 says NOT_PROVEN for it: one (b) pair.
  assert.equal(status, 1);
  assert.match(
    out,
    /CONTRADICTION \(b\) backend FR-008 \[id:BP-GRADE-001\]: credits backend\/src\/u\/u\.spec\.ts:6 <-> NOT_PROVEN backend\/src\/u\/u\.spec\.ts:7/
  );
});

const CREDIT_TITLE = 'BP-ACCOUNT-STATUS-001 FR-016: every edge is enforced';
const NP_TITLE = 'BP-ACCOUNT-STATUS-001 FR-016 NOT_PROVEN (stale note)';
const REVIEWED_PAIR = {
  crediting_file: 'backend/src/b/credit.spec.ts',
  crediting_title: CREDIT_TITLE,
  not_proven_file: 'backend/src/b/honest.spec.ts',
  not_proven_title: NP_TITLE,
  row_label: 'FR-016',
  row_key: 'id:BP-ACCOUNT-STATUS-001',
  count: 1,
  reason: 'the crediting assertions prove every edge of the row; the NOT_PROVEN note predates them',
};
const held = (entries, unresolved = []) => JSON.stringify({ entries, unresolved });
const itLine = (title) => `it(${JSON.stringify(title)}, () => {});\n`;

test('reviewed entries: a matching entry clears its contradiction; a stale entry fails; a reasonless entry fails', (t) => {
  const files = {
    'backend/src/b/credit.spec.ts':
      "it('BP-ACCOUNT-STATUS-001 FR-016: every edge is enforced', () => {});\n",
    'backend/src/b/honest.spec.ts':
      "it('BP-ACCOUNT-STATUS-001 FR-016 NOT_PROVEN (stale note)', () => {});\n",
  };
  const entry = REVIEWED_PAIR;
  const ok = fixtureRoot(t, { ...files, 'r.json': held([entry]) });
  assert.equal(run(ok, join(ok, 'r.json')).status, 0);

  const staleRoot = fixtureRoot(t, {
    ...files,
    'r.json': held([entry, { ...entry, row_label: 'FR-017' }]),
  });
  const stale = run(staleRoot, join(staleRoot, 'r.json'));
  assert.equal(stale.status, 1);
  assert.match(stale.out, /STALE reviewed entry: FR-017 id:BP-ACCOUNT-STATUS-001/);

  const fixed = fixtureRoot(t, {
    'backend/src/b/credit.spec.ts': files['backend/src/b/credit.spec.ts'].replace(
      ':',
      ' NOT_PROVEN (x):'
    ),
    'backend/src/b/honest.spec.ts': files['backend/src/b/honest.spec.ts'],
    'r.json': held([entry]),
  });
  const gone = run(fixed, join(fixed, 'r.json'));
  assert.equal(gone.status, 1, 'an entry whose contradiction was fixed is stale');
  assert.match(gone.out, /STALE reviewed entry: FR-016/);

  const short = fixtureRoot(t, {
    ...files,
    'r.json': held([{ ...entry, reason: 'ok' }]),
  });
  assert.equal(run(short, join(short, 'r.json')).status, 1);
  assert.deepEqual(applyReviewed([], [entry]).stale, [entry]);
});

test('a reviewed entry is one title pair: a new crediting title in the same file pair is unreviewed', (t) => {
  const root = fixtureRoot(t, {
    'backend/src/b/credit.spec.ts':
      itLine(CREDIT_TITLE) + itLine('BP-ACCOUNT-STATUS-001 FR-016 credited (probe)'),
    'backend/src/b/honest.spec.ts': itLine(NP_TITLE),
    'r.json': held([REVIEWED_PAIR]),
  });
  const { status, out } = run(root, join(root, 'r.json'));
  assert.equal(status, 1);
  assert.match(out, /1 reviewed, 1 unreviewed/);
  assert.match(
    out,
    /CONTRADICTION \(b\) backend FR-016 \[id:BP-ACCOUNT-STATUS-001\]: credits backend\/src\/b\/credit\.spec\.ts:2 /
  );
  // The reviewed title replaced by a different crediting title: unreviewed, and the entry is stale.
  const swapped = fixtureRoot(t, {
    'backend/src/b/credit.spec.ts': itLine('BP-ACCOUNT-STATUS-001 FR-016 credited (swapped)'),
    'backend/src/b/honest.spec.ts': itLine(NP_TITLE),
    'r.json': held([REVIEWED_PAIR]),
  });
  const sw = run(swapped, join(swapped, 'r.json'));
  assert.equal(sw.status, 1);
  assert.match(sw.out, /0 reviewed, 1 unreviewed\), 1 stale reviewed entries/);
  const npSwapped = fixtureRoot(t, {
    'backend/src/b/credit.spec.ts': itLine(CREDIT_TITLE),
    'backend/src/b/honest.spec.ts': itLine(
      'BP-ACCOUNT-STATUS-001 FR-016 NOT_PROVEN (other reason)'
    ),
    'r.json': held([REVIEWED_PAIR]),
  });
  assert.match(run(npSwapped, join(npSwapped, 'r.json')).out, /0 reviewed, 1 unreviewed/);
});

test('a reviewed title pair covers exactly its count: a duplicate test is unreviewed, a short count is stale', (t) => {
  const files = {
    'backend/src/b/credit.spec.ts': itLine(CREDIT_TITLE) + itLine(CREDIT_TITLE),
    'backend/src/b/honest.spec.ts': itLine(NP_TITLE),
  };
  const one = fixtureRoot(t, { ...files, 'r.json': held([REVIEWED_PAIR]) });
  const dup = run(one, join(one, 'r.json'));
  assert.equal(dup.status, 1);
  assert.match(dup.out, /1 reviewed, 1 unreviewed/);
  const two = fixtureRoot(t, { ...files, 'r.json': held([{ ...REVIEWED_PAIR, count: 2 }]) });
  assert.equal(run(two, join(two, 'r.json')).status, 0);
  const three = fixtureRoot(t, { ...files, 'r.json': held([{ ...REVIEWED_PAIR, count: 3 }]) });
  const short = run(three, join(three, 'r.json'));
  assert.equal(short.status, 1);
  assert.match(short.out, /does not match exactly 3 live contradiction/);
});

test('an UNRESOLVED title fails unless held by surface, file, source and count; a stale hold fails', (t) => {
  const src = "it(t('BP-ACCOUNT-STATUS-001 FR-016 credited'), () => {});\n";
  const hold = {
    surface: 'backend',
    file: 'backend/src/u/u.spec.ts',
    source: 't ( "BP-ACCOUNT-STATUS-001 FR-016 credited" )',
    count: 1,
    reason: 'a runtime-built title held for review in this fixture only, not a real exception',
  };
  const bare = fixtureRoot(t, { 'backend/src/u/u.spec.ts': src, 'r.json': held([]) });
  const fail = run(bare, join(bare, 'r.json'));
  assert.equal(fail.status, 1);
  assert.match(fail.out, /UNRESOLVED UNREVIEWED backend backend\/src\/u\/u\.spec\.ts:1 t \( /);
  assert.match(fail.out, /1 unresolved titles \(0 reviewed, 1 unreviewed, 0 stale\)/);
  const ok = fixtureRoot(t, { 'backend/src/u/u.spec.ts': src, 'r.json': held([], [hold]) });
  assert.equal(run(ok, join(ok, 'r.json')).status, 0);
  const other = fixtureRoot(t, {
    'backend/src/u/u.spec.ts': src,
    'r.json': held([], [{ ...hold, source: 't ( "something else" )' }]),
  });
  assert.equal(run(other, join(other, 'r.json')).status, 1);
  const stale = fixtureRoot(t, {
    'backend/src/u/u.spec.ts': src,
    'r.json': held([], [{ ...hold, count: 2 }]),
  });
  const st = run(stale, join(stale, 'r.json'));
  assert.equal(st.status, 1);
  assert.match(st.out, /STALE reviewed unresolved title/);
  const reasonless = fixtureRoot(t, {
    'backend/src/u/u.spec.ts': src,
    'r.json': held([], [{ ...hold, reason: 'ok' }]),
  });
  assert.equal(run(reasonless, join(reasonless, 'r.json')).status, 1);
});

const PAIR_FILES = {
  'backend/src/b/credit.spec.ts': itLine(CREDIT_TITLE),
  'backend/src/b/honest.spec.ts': itLine(NP_TITLE),
};
const UNHELD = /0 reviewed, 1 unreviewed\), 1 stale reviewed entries/;

test('a reviewed pair is held by both files, its row label and its row key: any other value un-holds it', (t) => {
  const check = (files, entry, why) => {
    const root = fixtureRoot(t, { ...files, 'r.json': held([entry]) });
    const { status, out } = run(root, join(root, 'r.json'));
    assert.equal(status, 1, why);
    assert.match(out, UNHELD, why);
  };
  const ok = fixtureRoot(t, { ...PAIR_FILES, 'r.json': held([REVIEWED_PAIR]) });
  assert.equal(run(ok, join(ok, 'r.json')).status, 0, 'the exact pair is held');
  check(
    {
      'backend/src/b/moved.spec.ts': itLine(CREDIT_TITLE),
      'backend/src/b/honest.spec.ts': itLine(NP_TITLE),
    },
    REVIEWED_PAIR,
    'the held crediting title moved to another file'
  );
  check(
    {
      'backend/src/b/credit.spec.ts': itLine(CREDIT_TITLE),
      'backend/src/b/moved-np.spec.ts': itLine(NP_TITLE),
    },
    REVIEWED_PAIR,
    'the held NOT_PROVEN title moved to another file'
  );
  check(PAIR_FILES, { ...REVIEWED_PAIR, row_label: 'FR-017' }, 'another row label');
  check(PAIR_FILES, { ...REVIEWED_PAIR, row_key: 'id:BP-OTHER-001' }, 'another row key');
});

test('an UNRESOLVED hold is held by its surface and its file: another surface or a moved title un-holds it', (t) => {
  const src = "it(t('BP-ACCOUNT-STATUS-001 FR-016 credited'), () => {});\n";
  const hold = {
    surface: 'backend',
    file: 'backend/src/u/u.spec.ts',
    source: 't ( "BP-ACCOUNT-STATUS-001 FR-016 credited" )',
    count: 1,
    reason: 'a runtime-built title held for review in this fixture only, not a real exception',
  };
  const ok = fixtureRoot(t, { 'backend/src/u/u.spec.ts': src, 'r.json': held([], [hold]) });
  assert.equal(run(ok, join(ok, 'r.json')).status, 0, 'the exact hold is held');
  const UNHELD_TITLE = /1 unresolved titles \(0 reviewed, 1 unreviewed, 1 stale\)/;
  const surface = fixtureRoot(t, {
    'backend/src/u/u.spec.ts': src,
    'r.json': held([], [{ ...hold, surface: 'portal' }]),
  });
  const s = run(surface, join(surface, 'r.json'));
  assert.equal(s.status, 1, 'another surface');
  assert.match(s.out, UNHELD_TITLE);
  const moved = fixtureRoot(t, { 'backend/src/u/moved.spec.ts': src, 'r.json': held([], [hold]) });
  const m = run(moved, join(moved, 'r.json'));
  assert.equal(m.status, 1, 'the held title moved to another file');
  assert.match(m.out, UNHELD_TITLE);
  assert.match(m.out, /UNRESOLVED UNREVIEWED backend backend\/src\/u\/moved\.spec\.ts:1 /);
});

test('the reviewed file is validated: count, known fields, one entry per identity, objects only', (t) => {
  const { count: _count, ...noCount } = REVIEWED_PAIR;
  const hold = {
    surface: 'backend',
    file: 'backend/src/u/u.spec.ts',
    source: 't ( "x" )',
    count: 1,
    reason: 'a runtime-built title held for review in this fixture only, not a real exception',
  };
  const { count: _holdCount, ...holdNoCount } = hold;
  const cases = [
    [[noCount], [], /reviewed entry 0: count must be a positive integer/],
    [[{ ...REVIEWED_PAIR, count: 0 }], [], /reviewed entry 0: count must be a positive integer/],
    [[{ ...REVIEWED_PAIR, count: '1' }], [], /reviewed entry 0: count must be a positive integer/],
    [[{ ...REVIEWED_PAIR, count: 1.5 }], [], /reviewed entry 0: count must be a positive integer/],
    [
      [REVIEWED_PAIR],
      [holdNoCount],
      /reviewed unresolved title 0: count must be a positive integer/,
    ],
    [[{ ...REVIEWED_PAIR, reson: 'x' }], [], /reviewed entry 0: unknown field reson/],
    [
      [REVIEWED_PAIR],
      [{ ...hold, lines: [1] }],
      /reviewed unresolved title 0: unknown field lines/,
    ],
    [[REVIEWED_PAIR, REVIEWED_PAIR], [], /reviewed entry 1: duplicates reviewed entry 0/],
    [
      [REVIEWED_PAIR],
      [hold, hold],
      /reviewed unresolved title 1: duplicates reviewed unresolved title 0/,
    ],
    [[REVIEWED_PAIR, null], [], /reviewed entry 1: not an object/],
    [[REVIEWED_PAIR], ['x'], /reviewed unresolved title 0: not an object/],
  ];
  for (const [entries, unresolved, error] of cases) {
    const root = fixtureRoot(t, { ...PAIR_FILES, 'r.json': held(entries, unresolved) });
    const { status, out } = run(root, join(root, 'r.json'));
    assert.equal(status, 1, String(error));
    assert.match(out, error);
  }
  // `lines` is the one informational field a reviewed pair may carry.
  const lines = fixtureRoot(t, {
    ...PAIR_FILES,
    'r.json': held([{ ...REVIEWED_PAIR, lines: [[1, 1]] }]),
  });
  assert.equal(run(lines, join(lines, 'r.json')).status, 0);
});

test('an empty walk fails closed', (t) => {
  const root = fixtureRoot(t, EMPTY);
  const { status, out } = run(root);
  assert.equal(status, 1);
  assert.match(out, /no test files scanned/);
});

test('the repository tree has no unreviewed row-credit contradiction and no stale reviewed entry', () => {
  const lines = [];
  assert.equal(
    main(
      ['--root', DEFAULT_ROOT],
      (l) => lines.push(l),
      (l) => lines.push(l)
    ),
    0,
    lines.filter((l) => !l.startsWith('UNRESOLVED')).join('\n')
  );
});

test('G6.2 rule (a) removal fails the enclosing-describe fixture and restores', (t) => {
  guardRemovalProof(t, {
    testFile: import.meta.url,
    checker: 'check-row-credit-contradictions.mjs',
    testName:
      'rule (a): a crediting describe enclosing a NOT_PROVEN it for the same row is a contradiction',
    needle: "rule = 'a';",
    replacement: 'rule = null;',
  });
});
