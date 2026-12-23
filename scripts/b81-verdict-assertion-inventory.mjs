// Read-only batch-81 review aid: find complete old assertions intersecting removed
// diff lines, including multiline expect arguments whose first line did not move.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { currentAssertionEvidence } from './b81-assertion-source.mjs';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
const base = git('merge-base', 'origin/dev', 'HEAD').trim();
const files = git('diff', '--name-only', '--diff-filter=M', `${base}..HEAD`).trim().split('\n')
  .filter((p) => /(?:\.spec\.ts|\.test\.(?:ts|tsx|mjs))$/.test(p));
const assertions = [];
for (const file of files) {
  const diff = git('diff', '--unified=0', `${base}..HEAD`, '--', file);
  const removed = new Set();
  const insertedAfter = new Set();
  let oldLine = 0;
  for (const line of diff.split('\n')) {
    const hunk = /^@@ -(\d+)(?:,(\d+))? \+/.exec(line);
    if (hunk) oldLine = Number(hunk[1]) + (hunk[2] === '0' ? 1 : 0);
    else if (line.startsWith('---') || line.startsWith('+++')) continue;
    else if (line.startsWith('-')) removed.add(oldLine++);
    else if (line.startsWith('+')) insertedAfter.add(oldLine - 1);
    else if (line.startsWith(' ')) oldLine++;
  }
  const source = git('show', `${base}:${file}`);
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true,
    file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  function visit(node) {
    if (ts.isExpressionStatement(node)) {
      const text = node.getText(ast);
      if (/^(?:await\s+)?(?:expect\(|assert\.)/.test(text)) {
        const start = ast.getLineAndCharacterOfPosition(node.getStart(ast)).line + 1;
        const end = ast.getLineAndCharacterOfPosition(node.end).line + 1;
        if ([...removed].some((n) => n >= start && n <= end) ||
            [...insertedAfter].some((n) => n >= start && n < end))
          assertions.push({ file, start, end, assertion: text });
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);
}
if (process.argv.includes('--check')) {
  const review = JSON.parse(readFileSync('docs/evidence/b81-verdict-1220c-assertion-classification.json', 'utf8'));
  const id = (a) => `${a.file}:${a.start ?? a.base_start}:${a.end ?? a.base_end}`;
  const actual = assertions.map(id).sort();
  const classified = review.assertions.map(id).sort();
  const sourceById = new Map(assertions.map((a) => [id(a), a.assertion]));
  const kinds = ['replaced by a stronger assertion', 'covered elsewhere', 'genuinely dropped'];
  if (review.base !== base || JSON.stringify(actual) !== JSON.stringify(classified) ||
      new Set(classified).size !== classified.length ||
      review.assertions.some((a) => !kinds.includes(a.classification) || !a.replacement_or_coverage ||
        a.source_assertion !== sourceById.get(id(a)) || a.source_origin !== 'historical-merge-base'))
    throw new Error('batch-81 assertion classification is incomplete or stale');
  let current = 0;
  let suppressions = 0;
  for (const a of review.assertions) {
    if (/\bas\s+any\b/.test(a.source_assertion) && !a.replacement_assertion)
      throw new Error('historical suppression requires a source-bound current assertion');
    if (a.replacement_assertion !== undefined) {
      if (a.replacement_origin !== 'current-worktree')
        throw new Error('replacement assertion must be tagged as current-worktree');
      suppressions += currentAssertionEvidence(a.file, a.replacement_assertion).suppressions;
      current++;
    }
  }
  if (suppressions) throw new Error(`current-source assertion suppressions=${suppressions}`);
  const counts = kinds.map((kind) => `${kind}=${review.assertions.filter((a) => a.classification === kind).length}`);
  console.log(`B81_ASSERTION_REVIEW_OK total=${assertions.length} ${counts.join('; ')}`);
  console.log(`B81_CURRENT_ASSERTIONS_OK total=${current} suppressions=${suppressions} historical=${assertions.length}`);
} else {
  console.log(JSON.stringify({ base, head: git('rev-parse', 'HEAD').trim(), assertions }, null, 2));
}
