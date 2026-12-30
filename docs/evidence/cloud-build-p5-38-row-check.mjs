/**
 * p5-38 row check for features 04, 52 and 90. A reconstruction of the roadmap's
 * row counter, which is not in this repository; its scoping rule is the one in
 * docs/evidence/rows-e-own-feature-20261127.md.
 *
 * Rule: a row is an "- **FR-nnn** (ids)" bullet of a feature spec. It is
 * credited by one full test title (describe chain plus name) that holds the
 * label and one of its ids and no NOT_PROVEN. A title whose label and id could
 * credit rows of several specs credits only a spec that its title or file name
 * calls "feature N". Titles are read statically; no test runs.
 *
 * Run from the repository root: node docs/evidence/cloud-build-p5-38-row-check.mjs
 * Exit 1 when a row of features 04, 52 or 90 is uncredited.
 */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const root = process.cwd();
const ts = createRequire(join(root, 'package.json'))('typescript');
const CHECKED = ['4', '52', '90'];

const files = execFileSync('git', ['ls-files'], { encoding: 'utf8', maxBuffer: 1 << 28 })
  .split('\n')
  .filter((f) => /(\.(spec|test|e2e-spec)\.(ts|tsx|js|mjs|cjs)|_test\.dart)$/.test(f));

const rootName = (e) => {
  if (!e) return '';
  if (ts.isIdentifier(e)) return e.text;
  if (ts.isTaggedTemplateExpression(e)) return rootName(e.tag);
  return rootName(e.expression);
};

function dartTitles(file, src) {
  const call =
    /\b(group|test|testWidgets)\(\s*((?:'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")(?:\s*(?:'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"))*)/g;
  const out = [];
  let group = '';
  for (const [, kind, literals] of src.matchAll(call)) {
    const name = literals
      .match(/'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"/g)
      .map((x) => x.slice(1, -1))
      .join('');
    if (kind === 'group') group = name;
    else out.push({ file, title: `${group} ${name}`.trim() });
  }
  return out;
}

function scriptTitles(file, src) {
  const consts = {};
  for (const m of src.matchAll(/const ([A-Za-z_]\w*)\s*=\s*(['"`])((?:(?!\2)[^\\$])*)\2/g)) {
    consts[m[1]] = m[3];
  }
  const text = (n) => {
    if (ts.isStringLiteralLike(n)) return n.text;
    if (ts.isIdentifier(n)) return consts[n.text] ?? '';
    if (ts.isTemplateExpression(n)) {
      return n.head.text + n.templateSpans.map((s) => (text(s.expression) || '${}') + s.literal.text).join('');
    }
    if (ts.isBinaryExpression(n)) return text(n.left) + text(n.right);
    return '';
  };
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true);
  const out = [];
  const visit = (node, chain) => {
    if (ts.isCallExpression(node) && node.arguments.length >= 2) {
      const name = rootName(node.expression);
      const isDescribe = name === 'describe' || /^test\.describe/.test(node.expression.getText(sf));
      const isTest = !isDescribe && (name === 'it' || name === 'test');
      const title = isDescribe || isTest ? text(node.arguments[0]) : '';
      if (title && isTest) {
        out.push({ file, title: [...chain, title].join(' ') });
        return;
      }
      if (title) {
        node.arguments.slice(1).forEach((a) => ts.forEachChild(a, (c) => visit(c, [...chain, title])));
        return;
      }
    }
    ts.forEachChild(node, (c) => visit(c, chain));
  };
  visit(sf, []);
  return out;
}

const titles = files.flatMap((f) => {
  const src = readFileSync(join(root, f), 'utf8');
  return f.endsWith('.dart') ? dartTitles(f, src) : scriptTitles(f, src);
});

const owners = new Map();
const specs = {};
for (const f of readdirSync(join(root, 'features')).filter((x) => /^feature-\d+-.*\.md$/.test(x))) {
  const n = String(Number(f.match(/^feature-(\d+)-/)[1]));
  const md = readFileSync(join(root, 'features', f), 'utf8');
  specs[n] = [...md.matchAll(/^- \*\*(FR-\d{3})\*\* \(([^)]*)\)/gm)].map(([, label, raw]) => ({
    label,
    ids: raw.replace(/`/g, '').match(/(BP|INV|API)-[A-Z0-9-]*[0-9]/g) ?? [],
  }));
  for (const { label, ids } of specs[n]) {
    for (const id of ids) {
      const key = `${label}|${id}`;
      owners.set(key, (owners.get(key) ?? new Set()).add(n));
    }
  }
}

const has = (s, word) => new RegExp(`(?<![A-Z0-9-])${word}(?![0-9]|-[A-Z0-9])`).test(s);
const names = (t, n) => new RegExp(`feature[ _-]?0?${n}(?![0-9])`, 'i').test(`${t.title} ${t.file}`);
const candidates = (title) => {
  const out = new Set();
  for (const [key, set] of owners) {
    const [label, id] = key.split('|');
    if (has(title, label) && has(title, id)) set.forEach((x) => out.add(x));
  }
  return out;
};

let open = 0;
for (const n of CHECKED) {
  const uncredited = [];
  for (const { label, ids } of specs[n]) {
    const hits = titles.filter((t) => has(t.title, label) && ids.some((id) => has(t.title, id)));
    const mine = hits.filter((t) => names(t, n) || candidates(t.title).size === 1);
    const proven = mine.filter((t) => !t.title.includes('NOT_PROVEN'));
    const notProven = mine.filter((t) => t.title.includes('NOT_PROVEN'));
    if (proven.length === 0) {
      uncredited.push(`${label} ${ids.join(',')} NOT_PROVEN titles=${notProven.length} other-feature titles=${hits.length - mine.length}`);
    } else if (notProven.length > 0) {
      console.log(`note: feature ${n} ${label} is credited and also carries a NOT_PROVEN title`);
    }
  }
  open += uncredited.length;
  console.log(`feature ${n}: rows ${specs[n].length}, uncredited ${uncredited.length}`);
  uncredited.forEach((row) => console.log(`  ${row}`));
}
process.exitCode = open > 0 ? 1 : 0;
