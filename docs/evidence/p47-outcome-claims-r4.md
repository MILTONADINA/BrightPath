# P47 outcome-copy scanner: verifier round 4 correction

Requirement: feature 97 FR-011 / O-97-1 / INV-TRUTH-028. Scope: repository-local
parser and test correction only. No owner-copy, school-consent, release,
convergence or live-deployment approval is implied.

## Defect and correction

The former HTML/Markdown/MDX regex projection missed HTML entities, comments,
foreign-content CDATA and MDX expression/tag boundaries. The shared vocabulary
also omitted invisible separators such as U+2063. Malformed MDX did not fail
closed.

`check-outcome-claims.mjs` now delegates markup extraction to
`outcome-copy-parsers.mjs`: parse5 HTML trees, CommonMark/GFM and MDX syntax
trees, Acorn expression ESTree, and a fully parsed TSX compatibility projection
for multiline opening tags. There is no regex markup stripping or corpus-code
execution. Unicode normalization removes Default_Ignorable_Code_Point values in
both shared vocabulary entry points. Vendor byte pins, license notices,
compatibility projections and static-scope limitations are documented in
`scripts/vendor/outcome-claims/README.md`.

All prior scanner assertions remain. The existing gate loads the new regression
suite through its existing `check-outcome-claims.test.mjs` entry point, without
changing its corpus, floors, schema, vocabulary rules or gate threshold.

## Reproduction and local verification

Tests were added before the production correction:

    node --test --test-concurrency=1 scripts/check-outcome-claims-regressions.test.mjs
    RED regression exit=1

The retained local `scripts/outcome-claims-red.log` records all eight verbatim
verifier input probes failing, malformed MDX's missing exception, the actual
Play Store CLI bypass, and:

    PROPERTY attempted=3750; escaped=460; seeded-claims=4; inline-wrapper-families=30
    ℹ fail 12

After correction and formatting, the scanner battery was restored and rerun:

    node --test --test-concurrency=1 scripts/check-outcome-claims.test.mjs
    RESTORED scanner suite exit=0
    PROPERTY attempted=3750; escaped=0; seeded-claims=4; inline-wrapper-families=30
    ℹ tests 60
    ℹ pass 60
    ℹ fail 0

The property battery checks every character position, including whitespace and
both endpoints, for each of four claims across thirty named wrapper families.
This is a new deterministic battery, not an assertion that the verifier's
unnamed 10,880-case corpus or every possible syntax construction was replayed.

Preservation coverage includes the pre-existing legal/store regressions, honest
copy and accessible attributes, plus non-execution of MDX calls and imports.
Both named-entity and U+2063 probes are also appended to the real Play Store
notes and rejected through the declared-corpus CLI; tests restore those bytes in
`finally`. Tests that temporarily change scope/store files must not run in
parallel with another declared-corpus CLI or another copy of this battery.

Other local checks run in this session:

- `pnpm run test:contracts` from `apps/marketing`: exit 0, 62 tests passed.
- Marketing `pnpm exec tsc --noEmit` and focused ESLint: exit 0.
- Backend
  `NODE_OPTIONS=--max-old-space-size=8192 pnpm exec tsc -p tsconfig.build.json --noEmit`:
  exit 0, run as a tracked background process.
- Explicit ESLint recommended-config API check on the six authored scripts: zero
  diagnostics, exit 0. Vendor bytes are hash-checked, not reformatted.
- Scanner selftest and declared fifteen-corpus CLI: exit 0.
- Spec traceability, tenancy invariants, OpenAPI breaking, response-schema and
  deterministic freshness gates: exit 0. Their existing recorded debts were not
  changed. No backend source or contract changed; no backend-suite or
  backend-coverage claim is made.

Local `.log` files are diagnostic artifacts, ignored by Git. Commands above,
checked-in probes and the mutation runner allow independent reproduction.

## Mutation disposition

    node scripts/check-outcome-claims.mutations.mjs
    mutation runner exit=0
    MUTATION SUMMARY non-redundant=19; killed=19; redundant=1; restored originals

Each non-redundant run requires exit 1 and a named failing regression assertion,
not an import crash. The runner serializes runs and restores originals in
`finally`. A separate restored scanner run passed after mutation testing.

All thirteen reported scanner-suite survivors are treated as meaningful, not
excused as redundant, and are now independently killed:

- scope-secret-path, scope-file-symlink, scope-tree-symlink;
- graph-test-import, graph-config-parse, graph-config-options;
- duplicate-corpus-id, missing-corpus-id;
- positive-corpus-floor, integer-corpus-floor;
- scope-schema, unknown-corpus-kind;
- marketing-shared-vocabulary (now killed by the scanner suite itself).

Six additional operators remove the HTML tree projection, MDX static-expression
projection, MDX attribute parsing, MDX fail-closed path, Unicode normalization
or markup parser dispatch. They kill the eight verifier probes, malformed-MDX
regression and split-position property assertion.

One deliberately surviving operator changes `min_files > 0` to `min_files >= 1`.
It is classified redundant because the preceding `Number.isSafeInteger` guard
restricts the domain to integers. It is excluded from the non-redundant count.
No complete mutation score is claimed for all source operators, the verifier's
other unnamed operators, third-party parser internals or runtime content.
