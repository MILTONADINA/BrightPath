#!/usr/bin/env node
/** Bounded FR-011 mutations. Serial, local, originals restored even on failure. */
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const scanner = 'scripts/check-outcome-claims.mjs';
const parser = 'scripts/outcome-copy-parsers.mjs';
const vocabulary = 'apps/marketing/src/lib/public-claims.ts';
const suite = 'scripts/check-outcome-claims.test.mjs';
const operators = [
  [
    'html-parser-projection',
    parser,
    'return visit(parseFragment(text));',
    'return text;',
    'verifier regression: (semicolonless|named|HTML comment|Markdown HTML comment|foreign)',
  ],
  [
    'mdx-static-projection',
    parser,
    'return expressionText(node.data?.estree, separator);',
    "return '';",
    'verifier regression: MDX static',
  ],
  [
    'mdx-attribute-parser',
    parser,
    'return mdxParser.parse(text);',
    'return markdownParser.parse(text);',
    'verifier regression: MDX attribute',
  ],
  [
    'mdx-fail-closed',
    parser,
    "if (path.endsWith('.mdx')) {",
    'if (false) {',
    'malformed MDX fails closed',
  ],
  [
    'unicode-ignorable',
    vocabulary,
    String.raw`.replace(/\p{Default_Ignorable_Code_Point}/gu, '')`,
    String.raw`.replace(/[\u00AD\u200B-\u200D\u2060\uFEFF]/g, '')`,
    'invisible (separator|format)|entity/separator probes',
  ],
  [
    'parser-dispatch',
    scanner,
    'if (/\\.(?:html|md|mdx)$/.test(path)) return markupSegments(path, text);',
    '',
    'all-character split property',
  ],
  [
    'scope-secret-path',
    scanner,
    String.raw`/(?:^|\/)\.env(?:\.|$)/.test(rel)`,
    'false',
    'secret paths fail',
  ],
  [
    'scope-file-symlink',
    scanner,
    'if (lstatSync(current).isSymbolicLink())',
    'if (false)',
    'file and ancestor symlinks',
  ],
  [
    'scope-tree-symlink',
    scanner,
    'if (entry.isSymbolicLink())',
    'if (false)',
    'tree symlinks fail',
  ],
  [
    'graph-test-import',
    scanner,
    'if (TEST.test(path))',
    'if (false)',
    'graph rejects imported tests',
  ],
  [
    'duplicate-corpus-id',
    scanner,
    "typeof corpus.id === 'string' && !(corpus.id in counts)",
    "typeof corpus.id === 'string'",
    'corpus IDs, floors and kind',
  ],
  [
    'missing-corpus-id',
    scanner,
    "typeof corpus.id === 'string' && !(corpus.id in counts)",
    '!(corpus.id in counts)',
    'corpus IDs, floors and kind',
  ],
  [
    'positive-corpus-floor',
    scanner,
    'Number.isSafeInteger(corpus.min_files) && corpus.min_files > 0',
    'Number.isSafeInteger(corpus.min_files)',
    'corpus IDs, floors and kind',
  ],
  [
    'integer-corpus-floor',
    scanner,
    'Number.isSafeInteger(corpus.min_files) && corpus.min_files > 0',
    'corpus.min_files > 0',
    'corpus IDs, floors and kind',
  ],
  [
    'graph-config-parse',
    scanner,
    'if (config.error)',
    'if (false)',
    'graph rejects imported tests',
  ],
  [
    'graph-config-options',
    scanner,
    'if (parsed.errors.some((error) => error.code !== 18003))',
    'if (false)',
    'graph rejects imported tests',
  ],
  [
    'scope-schema',
    scanner,
    "assert.equal(scope.schema_version, 1, 'unknown copy scope schema');",
    '',
    'CLI rejects an unknown scope schema',
  ],
  [
    'unknown-corpus-kind',
    scanner,
    'else throw new Error(`unknown corpus kind: ${corpus.kind}`);',
    'else files = [corpus.path];',
    'corpus IDs, floors and kind',
  ],
  [
    'marketing-shared-vocabulary',
    vocabulary,
    '  ...OUTCOME_RULES,',
    '',
    'school-attributed positive-result claims',
  ],
];
// Equivalent on the preceding safe-integer domain; survival is expected and
// classified, not included in the killed/non-redundant numerator.
const redundant = [
  'positive-floor-equivalent',
  scanner,
  'corpus.min_files > 0',
  'corpus.min_files >= 1',
  'corpus IDs, floors and kind',
];
const originals = new Map(
  [scanner, parser, vocabulary].map((path) => [path, readFileSync(resolve(root, path), 'utf8')])
);
let killed = 0;
try {
  for (const [name, path, oldText, newText, pattern] of [...operators, redundant]) {
    const original = originals.get(path);
    assert.equal(original.split(oldText).length, 2, `non-unique mutation site: ${name}`);
    writeFileSync(resolve(root, path), original.replace(oldText, newText));
    let run;
    try {
      run = spawnSync(
        process.execPath,
        [
          '--test',
          '--test-concurrency=1',
          '--test-reporter=tap',
          `--test-name-pattern=${pattern}`,
          suite,
        ],
        { cwd: root, encoding: 'utf8', timeout: 120000 }
      );
    } finally {
      writeFileSync(resolve(root, path), original);
    }
    assert.ifError(run.error);
    const failures = run.stdout.split('\n').filter((line) => /^not ok \d+ - FR-011/.test(line));
    if (name === redundant[0]) {
      assert.equal(run.status, 0, run.stdout + run.stderr);
      console.log(`REDUNDANT ${name}: exit=0; >0 and >=1 are equivalent for safe integers`);
    } else {
      assert.equal(run.status, 1, `surviving mutation ${name}\n${run.stdout}\n${run.stderr}`);
      assert.ok(
        failures.length > 0,
        `no regression assertion failed: ${name}\n${run.stdout}\n${run.stderr}`
      );
      killed++;
      console.log(`MUTATION ${name}: expected-failure exit=${run.status}; ${failures.join(' | ')}`);
    }
  }
} finally {
  for (const [path, original] of originals) writeFileSync(resolve(root, path), original);
}
console.log(
  `MUTATION SUMMARY non-redundant=${operators.length}; killed=${killed}; redundant=1; restored originals`
);
