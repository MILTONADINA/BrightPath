# Gate [15b] portal lint — 2026-11-27

Gate command (scripts/ci-local-gates.sh, section `[15b]`):

    pnpm --filter @brightpath/portal --fail-if-no-match exec eslint . --max-warnings=0

The ESLint configuration (`apps/portal/eslint.config.js`) already ignores
`src/integrations/supabase/**`, so the generated Supabase `types.ts` and
`client.ts` are not linted. No configuration, rule, ignore list or
`--max-warnings` value was changed, and no suppression comment was added.

## Before (base 13e7376540, dev at the time this branch was cut)

Measured by linting the base tree (git archive of 13e7376540) over every
portal `.ts/.tsx` file this branch modifies or deletes (390 warnings,
3 errors), plus the 9 warnings in files the branch does not touch, which are
unchanged (counselling 6, ExitChecklist.tsx 2, ExitItemRow.tsx 1).

| rule | severity | count |
| --- | --- | --- |
| react-refresh/only-export-components | warning | 398 |
| react-hooks/exhaustive-deps | warning | 1 |
| no-irregular-whitespace | error | 2 |
| jsx-a11y/control-has-associated-label | error | 1 |
| total | | 3 errors, 399 warnings |

Largest directories before (files touched by this branch): src/pages/alumni 59,
src/pages/tertiary 30, src/pages/clinical 27, src/components/lms 20,
src/pages/tvet 20, src/pages/tertiary-attendance 16, src/pages/university 15,
src/components/grades 12.

## What was done

1. Errors (commit 5c2e959c72): claim-matcher.ts wrote its invisible-character
   class with raw soft-hyphen / zero-width / BOM characters; it now uses `\u`
   escapes for the same set (pinned by in-product-claims-normalize-copy.test.ts).
   DurableFileUpload's hidden file input is `aria-labelledby` its visible
   choose-file label (pinned in us-15-3-durable-file-upload.test.tsx).
2. react-hooks/exhaustive-deps (commit dc034e7a5a): see below.
3. react-refresh/only-export-components (commits 80202a3363, a10f3f3ef5):
   non-component exports moved to sibling `<Component>.helpers.ts(x)` modules,
   importers and `vi.mock` paths rewired.
4. Merge of dev (683166d734): StepUpDialog.tsx conflicted; it is outside this
   lane, so dev's version is taken verbatim and CeremonyShell.tsx re-exports
   `CEREMONY_BUTTON_SX` from CeremonyShell.helpers so its import resolves.

## exhaustive-deps cases

| file | classification | resolution |
| --- | --- | --- |
| src/pages/tertiary/exams-schedule/shared/usePagedRows.tsx:12 | real bug: `rows ?? []` built a new array every render, so the memoised page was recomputed and returned as a new reference while the read was pending | fallback memoised on `rows`; usePagedRows.test.tsx fails on the old hook (`expected [] to be []  // Object.is equality`) and passes on the fix |

## After (post-merge of dev 683166d734, full gate command)

| rule | severity | count |
| --- | --- | --- |
| react-refresh/only-export-components | warning | 9 |
| everything else | | 0 |
| total | | 0 errors, 9 warnings |

The gate still exits 1 (`ESLint found too many warnings (maximum: 0).`).

## What remains

- Excluded paths (6, counselling pages, finished after those jobs land):
  src/pages/counseling/CounselingStates.tsx:24, :26, :170;
  src/pages/counseling/ReferralForm.tsx:43;
  src/pages/counseling/workspace/DisclosureDialog.tsx:38, :46.
- Blocked by a pin outside this lane (3):
  src/pages/principal/ExitChecklist.tsx:40, :49 (EXIT_ITEM_LABEL,
  EXIT_STATE_TEXT) and src/pages/employment/components/exit/ExitItemRow.tsx:17
  (ITEM_KIND_LABELS). The label maps contain payroll/payslip text, and
  scripts/cross-repo-contracts/staff--us-17-1-payroll-separation.test.mjs pins
  the exact per-file payroll-mention count for these two files in a closed list.
  Moving the maps would fail that contract test, so the fix needs that list
  updated (the maps' new `*.helpers.ts` paths added, the counts moved) in the same
  change, which is outside apps/portal/**.
- StepUpDialog's own warning was fixed on dev (step-up-purpose-labels.ts).

## Cleanup in this continuation

The earlier commits had also edited three files in excluded paths (an import
path only): StepUpDialog.tsx and pages/library/LibraryCirculationDesk.tsx and
LibraryCopiesLicences.tsx. All three are now byte-identical to origin/dev;
CeremonyShell.tsx and components/library/LibraryViewStates.tsx re-export the
moved style constant so those imports still resolve (ESLint reports no
warning for the re-export).

The export-move codemod had written 90 empty `<Component>.helpers.ts` files
(where an export was only used locally, it removed the `export` keyword but
still created the sibling file). None was imported; all 90 are deleted
(commit 9148cb1592).

## Other checks (this continuation, post-merge tree)

- Portal typecheck ratchet (`bash scripts/portal-typecheck-ratchet.sh`):
  `portal diagnostic identities: 0 occurrences, 0 identities`, `PASS`.
- Changed portal `src` files: none over 300 lines.
- Whole portal suite (`--maxWorkers=3`, host load ~30–50): 7 files / 9 tests
  failed, 3191 files / 27634 tests passed. Every failure was a 30 s test timeout
  or a vitest worker-start timeout. On rerun, 8 of the 10 affected files pass; the
  remaining 3 tests (FR-004 50-learner commit, AssessmentsManagement
  BP-BLUEPRINT-0643/0647) also fail identically on an untouched origin/dev
  tree run back to back under the same load. They passed on that dev tree at a
  lower load, so this is load-sensitive timing, not this change.
- `bash scripts/semgrep-invariants-ratchet.sh`: could not be evaluated. Both
  runs failed closed on per-file Semgrep timeouts (12 and then 7), all in
  backend/ files this branch does not touch. A portal-only scan with the same
  rules reported 0 results. Its one error is a timeout on the unchanged generated
  `src/types/database.types.ts`.
