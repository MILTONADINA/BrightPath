# Backend lint step 4a — non-formatting ESLint errors (2026-11-27)

Scope: every ESLint error other than `prettier/prettier` reported by backend
`lint:ci` (ESLint over `{src,apps,libs,test}/**/*.ts`, `--max-warnings=0`),
outside the 163 over-long files other jobs are splitting (every `*.service.ts`
or `@Controller` file that has `prettier/prettier` errors in the baseline
report) and outside `backend/src/release-authority/`. No generated file was
touched. No `eslint.config.*`, rule, threshold or `--max-warnings` change.

Baseline report: `~/Projects/BrightPath-runtime/evidence/lint/backend-lint-61c70175b1.json`
(dev `61c70175b1`). Final report: full `npm run lint:ci -- -f json` on
`80537d78b4` (after the dev merge and the follow-up fixes), counted with a
script that applies the exclusion above.

## Counts (in scope)

| rule | before | after |
| --- | ---: | ---: |
| @typescript-eslint/require-await | 416 | 0 |
| @typescript-eslint/no-unnecessary-type-assertion | 256 | 0 |
| @typescript-eslint/no-unused-vars | 109 | 0 |
| @typescript-eslint/no-base-to-string | 20 | 0 |
| @typescript-eslint/no-unsafe-function-type | 14 | 0 |
| @typescript-eslint/no-redundant-type-constituents | 13 | 0 |
| no-control-regex | 10 | 0 |
| @typescript-eslint/restrict-template-expressions | 8 | 0 |
| @typescript-eslint/only-throw-error | 5 | 0 |
| @typescript-eslint/prefer-promise-reject-errors | 4 | 0 |
| @typescript-eslint/unbound-method | 3 | 0 |
| @typescript-eslint/no-unsafe-enum-comparison | 3 | 0 |
| no-useless-escape | 2 | 0 |
| @typescript-eslint/no-require-imports | 1 | 0 |
| @typescript-eslint/no-this-alias | 1 | 0 |
| no-irregular-whitespace | 1 | 0 |
| **total** | **866** | **0** |

## Remaining (out of scope, left on purpose)

12 non-prettier errors remain, all in the excluded over-long files (they are
owned by the split jobs): 7 no-unnecessary-type-assertion, 3
no-unsafe-function-type, 1 require-await, 1 unbound-method (baseline had 20 in
that set). The other remaining lint:ci errors are 781 `prettier/prettier`
(formatting, another job) and 904 warnings.

## Work log

1. `167a017ce7` (earlier worker): no-unnecessary-type-assertion and
   no-unused-vars, 244 files.
2. `985ba2454d` (earlier worker): require-await and the remaining rules,
   141 files. Real bugs found, each with a test failing on the old code:
   export and CSV cells printed plain objects as `[object Object]`;
   `canonicalAuditValue` collided every object on one hash input; the alumni
   directory list filter accepted a nested-object query value as
   `[object Object]`.
3. Merge of `origin/dev` (`30ca6f91e5`). Conflicts: `grade-appeal.service.ts`
   kept this branch's Promise-executor form so the deadline/evidence assertion
   throws stay rejections; `graph-department-acceptance-report-runner.ts`
   took dev's identity-helper imports and string-only `typedErrorLine`.
4. `f23dbaef17`: two re-touched test-double lines no longer carry
   `as unknown as`.
5. `80537d78b4`: 16 errors that arrived with dev (14 assertion, 2
   require-await). Prisma results use a variable annotation instead of a
   cast; the biometric evidence helpers return a Promise whose executor runs
   the admission checks so every refusal is still a rejection.
6. `89bed557c1`: `jest.requireActual<typeof import(...)>` in the
   academic-publication spec helper made Semgrep report PartialParsing,
   failing the invariants ratchet; the type argument now comes from a
   type-only namespace import.

## Checks run on this branch

- `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit`: exit 0.
- `npx jest src/common/validation --maxWorkers=3`: 15 suites / 346 tests passed.
- `node scripts/check-openapi-freshness.mjs`: PASS, no regeneration.
- `node scripts/check-cross-surface-source-proofs.mjs`: PASS.
- `node scripts/check-behavioural-proofs.mjs`: PASS.
- `bash scripts/semgrep-invariants-ratchet.sh`: the first run failed on the
  parser error fixed in step 6 and on a timeout in `financial.service.spec.ts`.
  The second run had no parser error, but 5 per-file Timeouts in files
  identical to `origin/dev` while host load average was around 30. With
  `SEMGREP_TIMEOUT=30` (the `--timeout=30` the CI workflow uses) it passed:
  "Semgrep scan errors: 0 (baseline 0)" and "semgrep invariants: 0 findings /
  0 fingerprints (baseline 0 / 0)", PASS.
