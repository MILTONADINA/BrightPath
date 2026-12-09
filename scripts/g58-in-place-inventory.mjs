#!/usr/bin/env node
/** INV-VERIFY-013: conservative source census, not a semantic guard certifier. */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, posix } from 'node:path';
import ts from 'typescript';

const paths = execFileSync(
  'git',
  ['ls-files', '--cached', '--others', '--exclude-standard', '-z', 'apps/portal/src'],
  { encoding: 'utf8' }
)
  .split('\0')
  .filter(
    (path) =>
      /\.[jt]sx?$/.test(path) &&
      !/(?:^|\/)(?:tests|__tests__)\/|\.(?:test|spec)\.[jt]sx?$/.test(path)
  )
  .sort();
const sources = new Map();
const approved = new Map([
  [
    'pages/finance/collection/FeeDraftsPage.tsx',
    'YES: New and listed-row replacement guarded; r3-independent-fee-page',
  ],
  [
    'pages/finance/collection/FeeDraftEditor.tsx',
    'YES: Cancel guarded; baseline dirty registration; parent replacements covered by FeeDraftsPage',
  ],
  [
    'pages/admin/role-grants/RoleGrantsPage.tsx',
    'PARTIAL: issue/revocation correction, reopen, target replacement and cancel covered; separate session-revoke target remains G5.8 residue',
  ],
  [
    'pages/admin/role-grants/GrantIssueDialog.tsx',
    'YES: cancel/Escape/backdrop guarded; corrected issue fields owned by workspace',
  ],
  [
    'pages/admin/role-grants/GrantRevokeDialog.tsx',
    'YES: controlled draft owned by workspace; cancel/Escape/backdrop guarded there',
  ],
  [
    'pages/attendance/ConfiguredSessionMark.tsx',
    'PARTIAL: uncommitted marks/onOpen covered; separately mounted committed-correction drafts remain G5.8 residue',
  ],
  [
    'pages/grades/GradeEntry.tsx',
    'YES: assessment replacement guarded; g58-assessment-replacement-unsaved-input',
  ],
  [
    'components/grades/lifecycle-entry/BulkDraftPanel.tsx',
    'YES: Cancel guarded; parent dirty cells remain registered after discard',
  ],
  [
    'components/grades/lifecycle-entry/GradeLifecycleEntry.tsx',
    'PARTIAL: cells and bulk cancel covered; untested conflict/reload replacement semantics remain G5.8 residue',
  ],
  [
    'pages/finance/adjustments/CorrectionsPage.tsx',
    'PARTIAL: source replacement guarded by this round; decision-note/lookup child drafts remain G5.8 residue',
  ],
  [
    'pages/finance/adjustments/RecordSettlementPage.tsx',
    'YES: review/back retains values; Start again only after authoritative success',
  ],
  [
    'pages/students/learner-onboard/LearnerOnboardPage.tsx',
    'YES: Start another only after authoritative success; validation/edit retains values',
  ],
  [
    'components/finance/StatementDialog.tsx',
    'N/A: read-only statement; student choice is a lookup filter (standing CTO ruling), no authored draft replacement',
  ],
]);
const pathSet = new Set(paths);
const short = (node, source) => node.getText(source).replace(/\s+/g, ' ').slice(0, 180);
for (const path of paths) {
  const text = readFileSync(path, 'utf8');
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
  const line = (node) => source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
  const row = {
    path,
    sha256: createHash('sha256').update(text).digest('hex'),
    state: [],
    inputs: [],
    replacementSites: [],
    registrations: [],
    imports: [],
    jsx: /\.[jt]sx$/.test(path),
  };
  const setters = new Set();
  const importLocal = (name) => {
    const base = name.startsWith('@/')
      ? 'apps/portal/src/' + name.slice(2)
      : name.startsWith('.')
        ? posix.normalize(posix.join(dirname(path), name))
        : null;
    const resolved =
      base &&
      [base, base + '.tsx', base + '.ts', base + '/index.tsx', base + '/index.ts'].find(
        (candidate) => pathSet.has(candidate)
      );
    if (resolved) row.imports.push(resolved);
  };
  function visit(node) {
    if (
      ts.isVariableDeclaration(node) &&
      node.initializer &&
      ts.isCallExpression(node.initializer) &&
      /(?:^|\.)(useState|useReducer|useForm)$/.test(node.initializer.expression.getText(source))
    ) {
      row.state.push({ line: line(node), expression: short(node, source) });
      if (
        ts.isArrayBindingPattern(node.name) &&
        node.name.elements[1] &&
        ts.isBindingElement(node.name.elements[1])
      )
        setters.add(node.name.elements[1].name.getText(source));
    }
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText(source);
      if (
        /(?:input|textarea|select|TextField|TextInput|Input|Select|Checkbox|Switch|Radio|Editor|Form|Picker|Grid)$/.test(
          tag
        )
      )
        row.inputs.push({ line: line(node), tag });
    }
    if (
      ts.isJsxAttribute(node) &&
      /^(?:onClick|onChange|onClose|onCancel|onOpen|onSelect|onValueChange|onTabChange|key)$/.test(
        node.name.getText(source)
      )
    )
      row.replacementSites.push({ line: line(node), expression: short(node, source) });
    if (
      ts.isCallExpression(node) &&
      /(?:useUnsavedInputGuard|useGuardedLeave)$/.test(node.expression.getText(source))
    )
      row.registrations.push({ line: line(node), expression: short(node, source) });
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      importLocal(node.moduleSpecifier.text);
    }
    if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments[0] &&
      ts.isStringLiteral(node.arguments[0])
    )
      importLocal(node.arguments[0].text);
    if (
      ts.isExportDeclaration(node) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    )
      importLocal(node.moduleSpecifier.text);
    ts.forEachChild(node, visit);
  }
  visit(source);
  function calls(node) {
    if (ts.isCallExpression(node) && setters.has(node.expression.getText(source)))
      row.replacementSites.push({ line: line(node), expression: short(node, source) });
    ts.forEachChild(node, calls);
  }
  calls(source);
  row.replacementSites.sort((a, b) => a.line - b.line);
  sources.set(path, row);
}
// Fixed point over every local import: delegated/custom-hook state and child editors
// must not vanish merely because their route has no useState or TextField itself.
const editable = new Set(
  [...sources.values()]
    .filter((row) => row.state.length || row.inputs.length)
    .map((row) => row.path)
);
let changed = true;
while (changed) {
  changed = false;
  for (const row of sources.values())
    if (!editable.has(row.path) && row.imports.some((path) => editable.has(path))) {
      editable.add(row.path);
      changed = true;
    }
}
const rows = [...sources.values()]
  .filter((row) => row.jsx && editable.has(row.path))
  .map((row) => ({
    ...row,
    coverage:
      approved.get(row.path.replace('apps/portal/src/', '')) ??
      'G5.8 RESIDUE: NOT proven covered; inspect listed sites',
  }));
const hash = createHash('sha256')
  .update(paths.map((path) => `${path}\0${sources.get(path).sha256}\n`).join(''))
  .digest('hex');
if (process.argv.includes('--json')) {
  console.log(
    JSON.stringify(
      {
        clause: 'INV-VERIFY-013',
        corpusHash: hash,
        sourceFiles: paths.length,
        candidateScreensAndComponents: rows.length,
        rows,
      },
      null,
      2
    )
  );
} else {
  console.log('# G5.8 in-place replacement census\n');
  console.log(
    'Generated by node scripts/g58-in-place-inventory.mjs. Source-bound, conservative inventory, NOT a zero-residue verdict. Every production portal TS/TSX/JS/JSX source is admitted; tests are excluded by path/suffix, not by reachability. Includes dormant screens. Local imports are followed to a fixed point, including custom-hook state and child editors. Replacement sites deliberately overinclude input changes, saved resets, filters and key changes. YES/PARTIAL rows are explicitly reviewed; every other candidate is listed as unproven G5.8 residue, never silently treated as covered. See the adjacent round-3 report for named high-priority residues. The JSON form includes full source hashes, controls, state declarations, local imports and every candidate site.\n'
  );
  console.log(
    `Corpus SHA-256: ${hash}. Sources: ${paths.length}. Candidate screens/components: ${rows.length}.\n`
  );
  console.log(
    '| Screen/component (file) | State/control evidence | In-place sites (:line in file at left) | Guard coverage / G5.8 residue |\n| --- | --- | --- | --- |'
  );
  const cell = (s) => s.replace(/\|/g, '&#124;');
  for (const row of rows) {
    const evidence =
      [
        ...row.state.map((s) => `${s.line}: ${s.expression.split(' = ')[0]}`),
        ...row.inputs.map((s) => `${s.line}: ${s.tag}`),
      ].join('; ') || 'Delegated editable state/controls (local import graph)';
    const refs =
      [...new Set(row.replacementSites.map((site) => site.line))].map((n) => `:${n}`).join(', ') ||
      ':1 (delegated; follow --json imports)';
    console.log(`| ${row.path} | ${cell(evidence)} | ${refs} | ${row.coverage} |`);
  }
}
console.error(
  `G58_IN_PLACE_CENSUS source_files=${paths.length} candidate_screens_components=${rows.length} corpus_sha256=${hash}`
);
