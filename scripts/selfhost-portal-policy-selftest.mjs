// INV-SEC-002 / feature 79 FR-009/010/012: execute real guards and single-rule
// mutants in child processes. In-memory modules only; no source/config writes.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { SELFHOST_TARGET, ROOT, inventoryErrors } from './selfhost-portal-policy.mjs';

const inventoryUrl = new URL('./selfhost-portal-policy.mjs', import.meta.url);
const evaluatorUrl = new URL(
  '../backend/src/common/security-content/header-policy.helper.ts',
  import.meta.url
);
const clean = {
  'cross-origin-embedder-policy': 'credentialless',
  'content-security-policy':
    "default-src 'self'; script-src 'self'; script-src-attr 'none'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self' blob:; frame-src 'none'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'; upgrade-insecure-requests",
  'content-security-policy-report-only': SELFHOST_TARGET,
};
const shell = '<link rel="stylesheet" href="/shell.css">';
const cases = [
  {
    id: 'singular-host-layer',
    file: inventoryUrl,
    line: "if (OUTSIDE_PORTAL_HEADER.test(outside)) throw new Error('security policy outside portal_headers');",
    probe: (m) =>
      assert.throws(
        () =>
          m.portalHeaders(
            '(portal_headers) {\n header Content-Security-Policy "a"\n}\nheader Content-Security-Policy "b"\n'
          ),
        /outside portal_headers/
      ),
  },
  {
    id: 'report-only-target',
    file: inventoryUrl,
    line: "if (target !== SELFHOST_TARGET) errors.push('step 5 requires the exact reviewed report-only target');",
    probe: (m) =>
      assert.ok(
        m
          .policyErrors({ ...clean, 'content-security-policy-report-only': undefined })
          .some((e) => e.includes('exact reviewed report-only target'))
      ),
  },
  {
    id: 'default-source-boundary',
    file: inventoryUrl,
    line: `['default-src', "'self'"],`,
    probe: (m) =>
      assert.ok(
        m
          .policyErrors({
            ...clean,
            'content-security-policy': clean['content-security-policy'].replace(
              "default-src 'self'; ",
              ''
            ),
          })
          .includes('enforced boundary changed: default-src')
      ),
  },
  {
    id: 'release-inline-style',
    file: inventoryUrl,
    line: "if (enforced !== SELFHOST_TARGET) errors.push('step 6 requires the reviewed enforced target (no inline-style decision receipt)');",
    probe: (m) =>
      assert.ok(
        m
          .policyErrors(
            {
              'cross-origin-embedder-policy': 'credentialless',
              'content-security-policy': SELFHOST_TARGET.replace(
                /'sha256-[^']+'/,
                "'unsafe-inline'"
              ),
            },
            6
          )
          .some((e) => e.includes('step 6 requires'))
      ),
  },
  {
    id: 'inline-shell-style',
    file: inventoryUrl,
    line: "if (/<style\\b|\\sstyle\\s*=/i.test(html)) errors.push('built shell contains inline CSS');",
    probe: (m) =>
      assert.ok(
        m
          .shellErrors(`${shell}<style>body{color:red}</style>`)
          .includes('built shell contains inline CSS')
      ),
  },
  {
    id: 'inline-shell-script',
    file: inventoryUrl,
    line: "if (scripts.some(([, body]) => body.trim())) errors.push('built shell contains inline script');",
    probe: (m) =>
      assert.ok(
        m
          .shellErrors(`${shell}<script>alert(1)</script>`)
          .includes('built shell contains inline script')
      ),
  },
  {
    id: 'inline-script-end-tag-whitespace',
    file: inventoryUrl,
    line: "if (scripts.some(([, body]) => body.trim())) errors.push('built shell contains inline script');",
    probe: (m) =>
      assert.ok(
        m
          .shellErrors(`${shell}<script>alert(1)</script >`)
          .includes('built shell contains inline script')
      ),
  },
  {
    id: 'external-font',
    file: inventoryUrl,
    line: "if (/fonts\\.(?:googleapis|gstatic)\\.com|load-fonts\\.js/i.test(html)) errors.push('unapproved external font dependency');",
    probe: (m) =>
      assert.ok(
        m
          .shellErrors(
            `${shell}<noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2"></noscript>`
          )
          .includes('unapproved external font dependency')
      ),
  },
  {
    id: 'host-coep',
    file: inventoryUrl,
    line: "if (headers['cross-origin-embedder-policy'] !== 'credentialless') errors.push('static portal COEP must match root credentialless policy');",
    probe: (m) =>
      assert.ok(
        m
          .policyErrors({ ...clean, 'cross-origin-embedder-policy': undefined })
          .includes('static portal COEP must match root credentialless policy')
      ),
  },
  {
    id: 'unused-font-origin',
    file: inventoryUrl,
    line: 'if (!LEGACY.has(name) || sources.some((source) => !LEGACY.get(name).includes(source))) {',
    replacement: 'if (false) {',
    probe: (m) =>
      assert.ok(
        m
          .policyErrors({
            ...clean,
            'content-security-policy': clean['content-security-policy'].replace(
              "style-src 'self' 'unsafe-inline'",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com"
            ),
          })
          .some((error) => error.includes('exceeds frozen self-host ceiling: style-src'))
      ),
  },
  {
    id: 'coep-drift',
    file: evaluatorUrl,
    line: "  'cross-origin-opener-policy',\n  'cross-origin-embedder-policy',",
    replacement: "  'cross-origin-opener-policy',",
    probe: (m) => {
      const a = { headers: { 'Cross-Origin-Embedder-Policy': 'credentialless' } };
      const b = { headers: {} };
      assert.deepEqual(m.compareEnvironmentHeaderSets(a, b, '  '), {
        outcome: 'fail',
        violations: [{ header: 'cross-origin-embedder-policy', reason: 'environment_drift' }],
      });
    },
  },
  {
    id: 'coep-applicability',
    file: evaluatorUrl,
    line: "    policy.surface === 'portal' &&",
    replacement: "    policy.surface === 'never-a-surface' &&",
    probe: (m) => {
      const result = m.evaluateResponseHeaders(
        { headers: {}, kind: 'static_asset', sensitive: false },
        { surface: 'portal', requireCsp: false }
      );
      assert.ok(
        result.outcome === 'fail' &&
          result.violations.some(
            (v) =>
              v.header === 'cross-origin-embedder-policy' && v.reason === 'portal_policy_mismatch'
          )
      );
    },
  },
];

async function load(entry, mutate) {
  let source = readFileSync(entry.file, 'utf8');
  if (mutate) {
    // Token matching ignores formatting without changing whitespace inside
    // strings/regexes. Exactly one real guard must be replaced, never a comment.
    const tokens = (text) => {
      const parsed = ts.createSourceFile('mutation.ts', text, ts.ScriptTarget.Latest, true);
      const result = [];
      const visit = (node) => {
        const children = node.getChildren(parsed);
        if (children.length) children.forEach(visit);
        else if (node.kind !== ts.SyntaxKind.EndOfFileToken && node.getWidth(parsed) > 0) {
          result.push({ text: node.getText(parsed), start: node.getStart(parsed), end: node.end });
        }
      };
      visit(parsed);
      return result;
    };
    const needle = tokens(entry.line);
    const haystack = tokens(source);
    const matches = [];
    for (let start = 0; start <= haystack.length - needle.length; start++) {
      if (needle.every((token, index) => token.text === haystack[start + index].text)) {
        matches.push([haystack[start].start, haystack[start + needle.length - 1].end]);
      }
    }
    assert.equal(matches.length, 1, `${entry.id}: exactly one guard must be mutated`);
    const [start, end] = matches[0];
    source = source.slice(0, start) + (entry.replacement ?? '') + source.slice(end);
  }
  if (entry.file === inventoryUrl) {
    source = source.replace(
      "'./check-portal-csp.mjs'",
      JSON.stringify(new URL('./check-portal-csp.mjs', import.meta.url).href)
    );
    source = source.replace(
      /fileURLToPath\(new URL\('\.\.\/', import\.meta\.url\)\)/,
      JSON.stringify(ROOT)
    );
  } else {
    source = ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    }).outputText;
  }
  return import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
}

const mutant = process.argv.find((arg) => arg.startsWith('--mutant='))?.slice('--mutant='.length);
if (mutant) {
  const entry = cases.find((candidate) => candidate.id === mutant);
  assert.ok(entry, 'unknown mutant');
  entry.probe(await load(entry, true)); // MUST fail: actual guard removed.
} else {
  assert.deepEqual(inventoryErrors(), [], 'actual repository inventory must pass');
  for (const entry of cases) {
    entry.probe(await load(entry, false));
    const child = spawnSync(
      process.execPath,
      [fileURLToPath(import.meta.url), `--mutant=${entry.id}`],
      { encoding: 'utf8' }
    );
    assert.equal(
      child.status,
      1,
      `${entry.id}: expected failing assertion with guard removed\n${child.stderr}`
    );
    assert.match(child.stderr, /AssertionError/);
    assert.doesNotMatch(child.stderr, /exactly one guard must be mutated/);
    console.log(`MUTATION ${entry.id}: expected failing child exit=1 with the guard removed`);
  }
  console.log(
    `PASS: self-hosted portal policy ${cases.length} restored guards and single-rule mutation proofs; exit=0`
  );
}
